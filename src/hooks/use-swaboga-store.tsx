import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Platform } from "react-native";

import { getSwabogaRepository, type SwabogaRepository } from "@/db/repository";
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
  MealType,
  NewFoodLogInput,
  ProfileInput,
  QuickFoodCandidate,
  ReminderSettings,
  UserProfile,
  WeightLog,
} from "@/types/nutrition";
import { computeWeeklyConsistencyStreak } from "@/utils/calendar";
import { getRecentDateKeys, getTodayDateKey } from "@/utils/date";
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
import { syncSwabogaWidgetSnapshot } from "@/widgets/swaboga-daily-widget";
import type { SwabogaWidgetSnapshot } from "@/widgets/swaboga-daily-widget.types";
import { buildSwabogaWidgetSnapshot } from "@/widgets/swaboga-widget-mapper";

type StoreStatus = "loading" | "ready" | "error";

interface SwabogaContextValue {
  status: StoreStatus;
  errorMessage: string | null;
  profile: UserProfile | null;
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
  logWeight: (weightKg: number) => Promise<void>;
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
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayDateKey()
  );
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
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>([]);
  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(
    () => createDefaultReminderSettings()
  );

  const loadData = useCallback(
    async (repository: SwabogaRepository, dateKey: string) => {
      const todayKey = getTodayDateKey();
      const trendKeys = getRecentDateKeys(todayKey, 7);

      const [
        loadedProfile,
        logs,
        myFoods,
        water,
        trends,
        allDates,
        weights,
        rawReminders,
        rawCustomQuickFoods,
      ] = await Promise.all([
        repository.getProfile(),
        repository.getFoodLogsByDate(dateKey),
        repository.getRecentAndFrequentFoods(5),
        repository.getWaterByDate(dateKey),
        repository.getRecentTrends(trendKeys),
        repository.getAllLoggedDates(),
        repository.getWeightLogs(10),
        repository.getSetting(REMINDER_SETTINGS_STORAGE_KEY),
        repository.getSetting(CUSTOM_QUICK_FOODS_STORAGE_KEY),
      ]);

      const resolvedTodayLogs =
        dateKey === todayKey ? logs : await repository.getFoodLogsByDate(todayKey);

      setProfile(loadedProfile);
      setFoodLogs(logs);
      setTodayFoodLogs(resolvedTodayLogs);
      setRecentFoods(myFoods.recent);
      setFrequentFoods(myFoods.frequent);
      setCustomQuickFoods(parseCustomQuickFoods(rawCustomQuickFoods));
      setWaterMl(water);
      setRecentTrends(trends);
      setLoggedDates(allDates);
      setWeightLogs(weights);
      setReminderSettings(parseReminderSettings(rawReminders));
    },
    []
  );

  const initialize = useCallback(async () => {
    setStatus("loading");
    setErrorMessage(null);
    try {
      const repository = await getSwabogaRepository();
      setRepo(repository);
      await loadData(repository, selectedDate);
      setStatus("ready");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Gagal membuka database lokal."
      );
      setStatus("error");
    }
  }, [loadData, selectedDate]);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const refresh = useCallback(async () => {
    if (!repo) {
      await initialize();
      return;
    }
    try {
      await loadData(repo, selectedDate);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Gagal memuat data harian."
      );
      setStatus("error");
    }
  }, [initialize, loadData, repo, selectedDate]);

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
      await loadData(activeRepo, selectedDate);
      return saved;
    },
    [loadData, profile, repo, selectedDate]
  );

  const addFoodLog = useCallback(
    async (input: NewFoodLogInput) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      const created = await activeRepo.addFoodLog(input);
      await loadData(activeRepo, selectedDate);
      return created;
    },
    [loadData, repo, selectedDate]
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
      await loadData(activeRepo, selectedDate);
      return updated;
    },
    [loadData, repo, selectedDate]
  );

  const deleteFoodLog = useCallback(
    async (id: number) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      await activeRepo.deleteFoodLog(id);
      await loadData(activeRepo, selectedDate);
    },
    [loadData, repo, selectedDate]
  );

  const adjustWater = useCallback(
    async (deltaMl: number) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      await activeRepo.adjustWaterByDate(selectedDate, deltaMl);
      await loadData(activeRepo, selectedDate);
    },
    [loadData, repo, selectedDate]
  );

  const logWeight = useCallback(
    async (weightKg: number) => {
      const activeRepo = repo ?? (await getSwabogaRepository());
      const todayKey = getTodayDateKey();
      if (profile) {
        await activeRepo.saveProfile({
          name: profile.name,
          gender: profile.gender,
          age: profile.age,
          heightCm: profile.heightCm,
          weightKg,
          targetWeightKg: profile.targetWeightKg,
          activityLevel: profile.activityLevel,
          goal: profile.goal,
        });
      }
      await activeRepo.addWeightLog(todayKey, weightKg);
      await loadData(activeRepo, selectedDate);
    },
    [loadData, profile, repo, selectedDate]
  );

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
    const sub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data as
          | { route?: string }
          | undefined;
        if (data?.route === "/add-food") {
          router.push("/add-food");
        } else {
          router.push("/");
        }
      }
    );
    return () => {
      sub.remove();
    };
  }, [router]);

  const summary = useMemo(
    () => summarizeDailyIntake(profile, foodLogs, waterMl),
    [profile, foodLogs, waterMl]
  );

  const weeklyStreak = useMemo(
    () => computeWeeklyConsistencyStreak(loggedDates, getTodayDateKey()),
    [loggedDates]
  );

  const todayKey = getTodayDateKey();
  const todayTrendPoint = useMemo(
    () => recentTrends.find((item) => item.dateKey === todayKey) ?? null,
    [recentTrends, todayKey]
  );

  const todayReminderItems = useMemo(
    () =>
      evaluateTodayReminders(
        reminderSettings,
        todayFoodLogs,
        todayTrendPoint?.waterMl ?? 0
      ),
    [reminderSettings, todayFoodLogs, todayTrendPoint]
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
      }),
    [profile, reminderSettings, todayTrendPoint, weeklyStreak]
  );

  const syncWidgetNow = useCallback(
    () => syncSwabogaWidgetSnapshot(widgetSnapshot),
    [widgetSnapshot]
  );

  useEffect(() => {
    if (status !== "ready") return;
    syncSwabogaWidgetSnapshot(widgetSnapshot);
  }, [status, widgetSnapshot]);

  const value = useMemo<SwabogaContextValue>(
    () => ({
      status,
      errorMessage,
      profile,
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
      reminderSettings,
      todayReminderItems,
      pendingReminderCount,
      widgetSnapshot,
      refresh,
      getTrendsInRange,
      getMonthlySummaries,
      getFoodLogsByDate,
      saveProfile,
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
      selectedDate,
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
      reminderSettings,
      todayReminderItems,
      pendingReminderCount,
      widgetSnapshot,
      refresh,
      getTrendsInRange,
      getMonthlySummaries,
      getFoodLogsByDate,
      saveProfile,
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
