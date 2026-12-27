import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform } from "react-native";

import { getSwabogaRepository, type SwabogaRepository } from "@/db/repository";
import { useCurrentTime } from "@/hooks/use-current-time";
import { APP_UPDATE_ROUTE } from "@/services/app-update";
import {
  ensureNotificationHandlerConfigured,
  syncDeviceMealReminders,
  type SyncReminderResult,
} from "@/services/meal-reminders";
import type {
  BarcodeProduct,
  DailySummary,
  DailyTrendPoint,
  FoodLog,
  FoodLogUpdateInput,
  GoalType,
  MealType,
  NewFoodLogInput,
  ProfileInput,
  QuickFoodCandidate,
  ReminderSettings,
  UserProfile,
  WeightLog,
} from "@/types/nutrition";
import { computeWeeklyConsistencyStreak } from "@/utils/calendar";
import {
  getRecentDateKeys,
  getTodayDateKey,
  shiftDateKey,
  toLocalDateKey,
} from "@/utils/date";
import { findGoalOn, type GoalRecord } from "@/utils/goal-history";
import { inferDefaultMealType } from "@/utils/my-foods";
import { summarizeDailyIntake } from "@/utils/nutrition";
import {
  createDefaultReminderSettings,
  evaluateTodayReminders,
  parseReminderSettings,
  REMINDER_SETTINGS_STORAGE_KEY,
  type PendingReminderItem,
} from "@/utils/reminders";
import {
  CUSTOM_QUICK_FOODS_STORAGE_KEY,
  type CustomQuickFoodItem,
  type NewCustomQuickFoodInput,
  parseCustomQuickFoods,
  removeCustomQuickFoodItem,
  upsertCustomQuickFood,
} from "@/utils/quick-foods";
import {
  isReviewNoticeDue,
  REVIEW_DISMISSED_STORAGE_KEY,
  REVIEW_HISTORY_DAYS,
  reviewTarget,
  type TargetReview,
} from "@/utils/target-review";
import { syncSwabogaWidgetSnapshot } from "@/widgets/swaboga-daily-widget";
import type { SwabogaWidgetSnapshot } from "@/widgets/swaboga-daily-widget.types";
import { buildSwabogaWidgetSnapshot } from "@/widgets/swaboga-widget-mapper";

/** Newest entries that the screens list. */
const LISTED_WEIGHTS = 10;

type StoreStatus = "loading" | "ready" | "error";

interface SwabogaContextValue {
  status: StoreStatus;
  errorMessage: string | null;
  profile: UserProfile | null;
  /** Goals and targets by the date they started, oldest first. */
  goalHistory: GoalRecord[];
  /** The goal and targets of a day, or null when they were never recorded. */
  getGoalOn: (dateKey: string) => GoalRecord | null;
  selectedDate: string;
  setSelectedDate: (dateKey: string) => void;
  foodLogs: FoodLog[];
  todayFoodLogs: FoodLog[];
  recentFoods: QuickFoodCandidate[];
  frequentFoods: QuickFoodCandidate[];
  customQuickFoods: CustomQuickFoodItem[];
  waterMl: number;
  summary: DailySummary;
  recentTrends: DailyTrendPoint[];
  loggedDates: string[];
  weeklyStreak: number;
  weightLogs: WeightLog[];
  /** How the weights differ from the forecast, or null when they do not. */
  targetReview: TargetReview | null;
  showReviewNotice: boolean;
  dismissReviewNotice: () => Promise<void>;
  reminderSettings: ReminderSettings;
  todayReminderItems: PendingReminderItem[];
  pendingReminderCount: number;
  widgetSnapshot: SwabogaWidgetSnapshot;
  refresh: () => Promise<void>;
  getTrendsInRange: (
    startDateKey: string,
    endDateKey: string
  ) => Promise<DailyTrendPoint[]>;
  getMonthlySummaries: (yearMonthPrefix: string) => Promise<DailyTrendPoint[]>;
  getFoodLogsByDate: (dateKey: string) => Promise<FoodLog[]>;
  saveProfile: (input: ProfileInput) => Promise<UserProfile>;
  setPastGoal: (goal: GoalType) => Promise<void>;
  addFoodLog: (input: NewFoodLogInput) => Promise<FoodLog>;
  addCustomQuickFood: (input: NewCustomQuickFoodInput) => Promise<void>;
  removeCustomQuickFood: (id: string) => Promise<void>;
  relogFood: (
    candidate: QuickFoodCandidate,
    mealType?: MealType
  ) => Promise<FoodLog>;
  updateFoodLog: (
    id: number,
    patch: FoodLogUpdateInput
  ) => Promise<FoodLog | null>;
  deleteFoodLog: (id: number) => Promise<void>;
  adjustWater: (deltaMl: number) => Promise<void>;
  getBarcodeProduct: (barcode: string) => Promise<BarcodeProduct | null>;
  saveBarcodeProduct: (product: BarcodeProduct) => Promise<void>;
  /** Resolves to the new goal when this weight changed it. */
  logWeight: (weightKg: number) => Promise<GoalType | null>;
  updateReminderSettings: (
    next: ReminderSettings,
    requestPermission?: boolean
  ) => Promise<SyncReminderResult>;
  syncWidgetNow: () => boolean;
}

const SwabogaContext = createContext<SwabogaContextValue | null>(null);

export function SwabogaProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<StoreStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [repo, setRepo] = useState<SwabogaRepository | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [goalHistory, setGoalHistory] = useState<GoalRecord[]>([]);
  const now = useCurrentTime();
  const todayKey = toLocalDateKey(now);
  const [selectedDate, setSelectedDateState] = useState<string>(todayKey);
  // Async work finishes after the user may have moved to another day, so it reads
  // the date from here instead of the value captured when it started.
  const selectedDateRef = useRef(selectedDate);
  const latestLoadRef = useRef(0);
  const [foodLogs, setFoodLogs] = useState<FoodLog[]>([]);
  const [todayFoodLogs, setTodayFoodLogs] = useState<FoodLog[]>([]);
  const [recentFoods, setRecentFoods] = useState<QuickFoodCandidate[]>([]);
  const [frequentFoods, setFrequentFoods] = useState<QuickFoodCandidate[]>([]);
  const [customQuickFoods, setCustomQuickFoods] = useState<
    CustomQuickFoodItem[]
  >([]);
  const [waterMl, setWaterMl] = useState<number>(0);
  const [recentTrends, setRecentTrends] = useState<DailyTrendPoint[]>([]);
  const [loggedDates, setLoggedDates] = useState<string[]>([]);
  const [allWeightLogs, setAllWeightLogs] = useState<WeightLog[]>([]);
  const [reviewIntake, setReviewIntake] = useState<DailyTrendPoint[]>([]);
  const [reviewDismissedOn, setReviewDismissedOn] = useState<string | null>(
    null
  );
  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(
    () => createDefaultReminderSettings()
  );

  const loadData = useCallback(
    async (repository: SwabogaRepository): Promise<boolean> => {
      const loadId = ++latestLoadRef.current;
      const dateKey = selectedDateRef.current;
      const currentDayKey = getTodayDateKey();
      const trendKeys = getRecentDateKeys(currentDayKey, 7);

      const [
        loadedProfile,
        goals,
        logs,
        myFoods,
        water,
        trends,
        allDates,
        weights,
        intake,
        rawReminders,
        rawCustomQuickFoods,
        dismissedOn,
      ] = await Promise.all([
        repository.getProfile(),
        repository.getGoalHistory(),
        repository.getFoodLogsByDate(dateKey),
        repository.getRecentAndFrequentFoods(6),
        repository.getWaterByDate(dateKey),
        repository.getRecentTrends(trendKeys),
        repository.getAllLoggedDates(),
        repository.getWeightLogs(200),
        repository.getTrendsInRange(
          shiftDateKey(currentDayKey, -REVIEW_HISTORY_DAYS),
          currentDayKey
        ),
        repository.getSetting(REMINDER_SETTINGS_STORAGE_KEY),
        repository.getSetting(CUSTOM_QUICK_FOODS_STORAGE_KEY),
        repository.getSetting(REVIEW_DISMISSED_STORAGE_KEY),
      ]);

      const resolvedTodayLogs =
        dateKey === currentDayKey
          ? logs
          : await repository.getFoodLogsByDate(currentDayKey);

      // A newer load has started and will bring fresher data.
      if (loadId !== latestLoadRef.current) return false;

      setProfile(loadedProfile);
      setGoalHistory(goals);
      setFoodLogs(logs);
      setTodayFoodLogs(resolvedTodayLogs);
      setRecentFoods(myFoods.recent);
      setFrequentFoods(myFoods.frequent);
      setCustomQuickFoods(parseCustomQuickFoods(rawCustomQuickFoods));
      setWaterMl(water);
      setRecentTrends(trends);
      setLoggedDates(allDates);
      setAllWeightLogs(weights);
      setReviewIntake(intake);
      setReviewDismissedOn(dismissedOn);
      setReminderSettings(parseReminderSettings(rawReminders));
      return true;
    },
    []
  );

  const initialize = useCallback(async () => {
    setStatus("loading");
    setErrorMessage(null);
    try {
      const repository = await getSwabogaRepository();
      setRepo(repository);
      if (await loadData(repository)) setStatus("ready");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Gagal membuka database lokal."
      );
      setStatus("error");
    }
  }, [loadData]);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const refresh = useCallback(async () => {
    if (!repo) {
      await initialize();
      return;
    }
    try {
      if (await loadData(repo)) {
        setErrorMessage(null);
        setStatus("ready");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Gagal memuat data harian."
      );
      setStatus("error");
    }
  }, [initialize, loadData, repo]);

  const setSelectedDate = useCallback(
    (dateKey: string) => {
      if (dateKey === selectedDateRef.current) return;
      selectedDateRef.current = dateKey;
      setSelectedDateState(dateKey);
      void refresh();
    },
    [refresh]
  );

  // At midnight, move on to the new day unless the user is viewing another date.
  const previousTodayRef = useRef(todayKey);
  useEffect(() => {
    const previousToday = previousTodayRef.current;
    if (previousToday === todayKey) return;
    previousTodayRef.current = todayKey;
    if (selectedDateRef.current === previousToday) {
      setSelectedDate(todayKey);
    } else {
      void refresh();
    }
  }, [refresh, setSelectedDate, todayKey]);

  const getMonthlySummaries = useCallback(
    async (yearMonthPrefix: string) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      return activeRepo.getMonthlySummaries(yearMonthPrefix);
    },
    [repo]
  );

  const getTrendsInRange = useCallback(
    async (startDateKey: string, endDateKey: string) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      return activeRepo.getTrendsInRange(startDateKey, endDateKey);
    },
    [repo]
  );

  const getFoodLogsByDate = useCallback(
    async (dateKey: string) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      return activeRepo.getFoodLogsByDate(dateKey);
    },
    [repo]
  );

  const saveProfile = useCallback(
    async (input: ProfileInput) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      const weightChanged = !profile || profile.weightKg !== input.weightKg;
      const saved = await activeRepo.saveProfile(input);
      if (weightChanged) {
        await activeRepo.addWeightLog(getTodayDateKey(), input.weightKg);
      }
      await loadData(activeRepo);
      return saved;
    },
    [loadData, profile, repo]
  );

  const getGoalOn = useCallback(
    (dateKey: string) => findGoalOn(goalHistory, dateKey),
    [goalHistory]
  );

  const setPastGoal = useCallback(
    async (goal: GoalType) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      await activeRepo.setPastGoal(goal);
      await loadData(activeRepo);
    },
    [loadData, repo]
  );

  const addFoodLog = useCallback(
    async (input: NewFoodLogInput) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      const created = await activeRepo.addFoodLog(input);
      await loadData(activeRepo);
      return created;
    },
    [loadData, repo]
  );

  const addCustomQuickFood = useCallback(
    async (input: NewCustomQuickFoodInput) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      const next = upsertCustomQuickFood(customQuickFoods, input);
      await activeRepo.setSetting(
        CUSTOM_QUICK_FOODS_STORAGE_KEY,
        JSON.stringify(next)
      );
      setCustomQuickFoods(next);
    },
    [customQuickFoods, repo]
  );

  const removeCustomQuickFood = useCallback(
    async (id: string) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      const next = removeCustomQuickFoodItem(customQuickFoods, id);
      await activeRepo.setSetting(
        CUSTOM_QUICK_FOODS_STORAGE_KEY,
        JSON.stringify(next)
      );
      setCustomQuickFoods(next);
    },
    [customQuickFoods, repo]
  );

  const relogFood = useCallback(
    async (candidate: QuickFoodCandidate, mealType?: MealType) => {
      return addFoodLog({
        dateKey: selectedDate,
        mealType: mealType ?? inferDefaultMealType(),
        foodName: candidate.foodName,
        portionLabel: candidate.portionLabel,
        calories: candidate.calories,
        proteinG: candidate.proteinG,
        carbsG: candidate.carbsG,
        fatG: candidate.fatG,
        source: candidate.source,
      });
    },
    [addFoodLog, selectedDate]
  );

  const updateFoodLog = useCallback(
    async (id: number, patch: FoodLogUpdateInput) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      const updated = await activeRepo.updateFoodLog(id, patch);
      await loadData(activeRepo);
      return updated;
    },
    [loadData, repo]
  );

  const deleteFoodLog = useCallback(
    async (id: number) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      await activeRepo.deleteFoodLog(id);
      await loadData(activeRepo);
    },
    [loadData, repo]
  );

  const adjustWater = useCallback(
    async (deltaMl: number) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      await activeRepo.adjustWaterByDate(selectedDate, deltaMl);
      await loadData(activeRepo);
    },
    [loadData, repo, selectedDate]
  );

  const logWeight = useCallback(
    async (weightKg: number) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      let newGoal: GoalType | null = null;
      if (profile) {
        const saved = await activeRepo.saveProfile({
          name: profile.name,
          gender: profile.gender,
          age: profile.age,
          heightCm: profile.heightCm,
          weightKg,
          targetWeightKg: profile.targetWeightKg,
          activityLevel: profile.activityLevel,
          goal: profile.goal,
          goalPace: profile.goalPace,
          calorieAdjustment: profile.calorieAdjustment,
        });
        if (saved.goal !== profile.goal) newGoal = saved.goal;
      }
      await activeRepo.addWeightLog(getTodayDateKey(), weightKg);
      await loadData(activeRepo);
      return newGoal;
    },
    [loadData, profile, repo]
  );

  const dismissReviewNotice = useCallback(async () => {
    const activeRepo = repo ?? (await getSwabogaRepository());
    const today = getTodayDateKey();
    await activeRepo.setSetting(REVIEW_DISMISSED_STORAGE_KEY, today);
    setReviewDismissedOn(today);
  }, [repo]);

  const getBarcodeProduct = useCallback(
    async (barcode: string) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      return activeRepo.getBarcodeProduct(barcode);
    },
    [repo]
  );

  const saveBarcodeProduct = useCallback(
    async (product: BarcodeProduct) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      await activeRepo.saveBarcodeProduct(product);
    },
    [repo]
  );

  const updateReminderSettings = useCallback(
    async (
      next: ReminderSettings,
      requestPermission = false
    ): Promise<SyncReminderResult> => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      await activeRepo.setSetting(
        REMINDER_SETTINGS_STORAGE_KEY,
        JSON.stringify(next)
      );
      setReminderSettings(next);
      return syncDeviceMealReminders(next, requestPermission);
    },
    [repo]
  );

  useEffect(() => {
    if (Platform.OS === "web") return;
    ensureNotificationHandlerConfigured();
    const openFromNotification = (response: Notifications.NotificationResponse) => {
      const data = response.notification.request.content.data as
        | { route?: string; mealType?: MealType | null }
        | undefined;
      if (data?.route === APP_UPDATE_ROUTE) {
        router.push(APP_UPDATE_ROUTE);
        return;
      }
      setSelectedDate(getTodayDateKey());
      if (data?.route === "/add-food") {
        router.push({
          pathname: "/add-food",
          params: data.mealType ? { meal: data.mealType } : {},
        });
      } else {
        router.navigate("/");
      }
    };
    const sub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        Notifications.clearLastNotificationResponse();
        openFromNotification(response);
      }
    );
    // A tap that started the app happened before the listener existed.
    const launchResponse = Notifications.getLastNotificationResponse();
    if (launchResponse) {
      Notifications.clearLastNotificationResponse();
      openFromNotification(launchResponse);
    }
    return () => {
      sub.remove();
    };
  }, [router, setSelectedDate]);

  const summary = useMemo(
    () => summarizeDailyIntake(profile, foodLogs, waterMl),
    [profile, foodLogs, waterMl]
  );

  const weightLogs = useMemo(
    () => allWeightLogs.slice(0, LISTED_WEIGHTS),
    [allWeightLogs]
  );

  const targetReview = useMemo(
    () =>
      profile &&
      reviewTarget({
        profile,
        weightLogs: allWeightLogs,
        dailyIntake: reviewIntake,
        goalHistory,
        todayKey,
      }),
    [allWeightLogs, goalHistory, profile, reviewIntake, todayKey]
  );
  const showReviewNotice =
    targetReview !== null && isReviewNoticeDue(reviewDismissedOn, todayKey);

  const weeklyStreak = useMemo(
    () => computeWeeklyConsistencyStreak(loggedDates, todayKey),
    [loggedDates, todayKey]
  );

  const todayTrendPoint = useMemo(
    () => recentTrends.find((item) => item.dateKey === todayKey) ?? null,
    [recentTrends, todayKey]
  );

  const todayReminderItems = useMemo(
    () =>
      evaluateTodayReminders(
        reminderSettings,
        todayFoodLogs,
        todayTrendPoint?.waterMl ?? 0,
        now
      ),
    [now, reminderSettings, todayFoodLogs, todayTrendPoint]
  );

  const pendingReminderCount = useMemo(
    () =>
      reminderSettings.enabled
        ? todayReminderItems.filter((item) => item.isDueNow).length
        : 0,
    [reminderSettings.enabled, todayReminderItems]
  );

  const widgetSnapshot = useMemo(
    () =>
      buildSwabogaWidgetSnapshot({
        profile,
        todayPoint: todayTrendPoint,
        weeklyStreak,
        reminderSettings,
        now,
      }),
    [now, profile, reminderSettings, todayTrendPoint, weeklyStreak]
  );

  const syncWidgetNow = useCallback(
    () => syncSwabogaWidgetSnapshot(widgetSnapshot),
    [widgetSnapshot]
  );

  // The snapshot is rebuilt every minute, so only push it when its content changes.
  const lastSyncedWidgetRef = useRef<string | null>(null);
  useEffect(() => {
    if (status !== "ready") return;
    const content = JSON.stringify(widgetSnapshot);
    if (content === lastSyncedWidgetRef.current) return;
    lastSyncedWidgetRef.current = content;
    syncSwabogaWidgetSnapshot(widgetSnapshot);
  }, [status, widgetSnapshot]);

  const value = useMemo<SwabogaContextValue>(
    () => ({
      status,
      errorMessage,
      profile,
      goalHistory,
      getGoalOn,
      selectedDate,
      setSelectedDate,
      foodLogs,
      todayFoodLogs,
      recentFoods,
      frequentFoods,
      customQuickFoods,
      waterMl,
      summary,
      recentTrends,
      loggedDates,
      weeklyStreak,
      weightLogs,
      targetReview,
      showReviewNotice,
      dismissReviewNotice,
      reminderSettings,
      todayReminderItems,
      pendingReminderCount,
      widgetSnapshot,
      refresh,
      getTrendsInRange,
      getMonthlySummaries,
      getFoodLogsByDate,
      saveProfile,
      setPastGoal,
      addFoodLog,
      addCustomQuickFood,
      removeCustomQuickFood,
      relogFood,
      updateFoodLog,
      deleteFoodLog,
      adjustWater,
      getBarcodeProduct,
      saveBarcodeProduct,
      logWeight,
      updateReminderSettings,
      syncWidgetNow,
    }),
    [
      status,
      errorMessage,
      profile,
      goalHistory,
      getGoalOn,
      selectedDate,
      setSelectedDate,
      foodLogs,
      todayFoodLogs,
      recentFoods,
      frequentFoods,
      customQuickFoods,
      waterMl,
      summary,
      recentTrends,
      loggedDates,
      weeklyStreak,
      weightLogs,
      targetReview,
      showReviewNotice,
      dismissReviewNotice,
      reminderSettings,
      todayReminderItems,
      pendingReminderCount,
      widgetSnapshot,
      refresh,
      getTrendsInRange,
      getMonthlySummaries,
      getFoodLogsByDate,
      saveProfile,
      setPastGoal,
      addFoodLog,
      addCustomQuickFood,
      removeCustomQuickFood,
      relogFood,
      updateFoodLog,
      deleteFoodLog,
      adjustWater,
      getBarcodeProduct,
      saveBarcodeProduct,
      logWeight,
      updateReminderSettings,
      syncWidgetNow,
    ]
  );

  return <SwabogaContext value={value}>{children}</SwabogaContext>;
}

export function useSwaboga(): SwabogaContextValue {
  const ctx = use(SwabogaContext);
  if (!ctx) {
    throw new Error("useSwaboga harus dipanggil di dalam SwabogaProvider.");
  }
  return ctx;
}
