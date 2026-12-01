import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { getSwabogaRepository, type SwabogaRepository } from "@/db/repository";
import type {
  DailySummary,
  DailyTrendPoint,
  FoodLog,
  NewFoodLogInput,
  ProfileInput,
  UserProfile,
  WeightLog,
} from "@/types/nutrition";
import { getRecentDateKeys, getTodayDateKey } from "@/utils/date";
import { summarizeDailyIntake } from "@/utils/nutrition";

type StoreStatus = "loading" | "ready" | "error";

interface SwabogaContextValue {
  status: StoreStatus;
  errorMessage: string | null;
  profile: UserProfile | null;
  selectedDate: string;
  setSelectedDate: (dateKey: string) => void;
  foodLogs: FoodLog[];
  waterMl: number;
  summary: DailySummary;
  recentTrends: DailyTrendPoint[];
  weightLogs: WeightLog[];
  refresh: () => Promise<void>;
  saveProfile: (input: ProfileInput) => Promise<UserProfile>;
  addFoodLog: (input: NewFoodLogInput) => Promise<FoodLog>;
  deleteFoodLog: (id: number) => Promise<void>;
  adjustWater: (deltaMl: number) => Promise<void>;
  logWeight: (weightKg: number) => Promise<void>;
}

const SwabogaContext = createContext<SwabogaContextValue | null>(null);

export function SwabogaProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<StoreStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [repo, setRepo] = useState<SwabogaRepository | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayDateKey()
  );
  const [foodLogs, setFoodLogs] = useState<FoodLog[]>([]);
  const [waterMl, setWaterMl] = useState<number>(0);
  const [recentTrends, setRecentTrends] = useState<DailyTrendPoint[]>([]);
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>([]);

  const loadData = useCallback(
    async (repository: SwabogaRepository, dateKey: string) => {
      const todayKey = getTodayDateKey();
      const trendKeys = getRecentDateKeys(todayKey, 7);

      const [loadedProfile, logs, water, trends, weights] = await Promise.all([
        repository.getProfile(),
        repository.getFoodLogsByDate(dateKey),
        repository.getWaterByDate(dateKey),
        repository.getRecentTrends(trendKeys),
        repository.getWeightLogs(10),
      ]);

      setProfile(loadedProfile);
      setFoodLogs(logs);
      setWaterMl(water);
      setRecentTrends(trends);
      setWeightLogs(weights);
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

  const summary = useMemo(
    () => summarizeDailyIntake(profile, foodLogs, waterMl),
    [profile, foodLogs, waterMl]
  );

  const value = useMemo<SwabogaContextValue>(
    () => ({
      status,
      errorMessage,
      profile,
      selectedDate,
      setSelectedDate,
      foodLogs,
      waterMl,
      summary,
      recentTrends,
      weightLogs,
      refresh,
      saveProfile,
      addFoodLog,
      deleteFoodLog,
      adjustWater,
      logWeight,
    }),
    [
      status,
      errorMessage,
      profile,
      selectedDate,
      foodLogs,
      waterMl,
      summary,
      recentTrends,
      weightLogs,
      refresh,
      saveProfile,
      addFoodLog,
      deleteFoodLog,
      adjustWater,
      logWeight,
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
