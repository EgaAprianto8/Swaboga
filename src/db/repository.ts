import * as SQLite from "expo-sqlite";
import { Platform } from "react-native";

import type {
  BarcodeProduct,
  DailyTrendPoint,
  FoodLog,
  FoodLogUpdateInput,
  FoodSource,
  GoalType,
  MealType,
  NewFoodLogInput,
  ProfileInput,
  UserProfile,
  WeightLog,
} from "@/types/nutrition";
import {
  BACKUP_COLUMNS,
  BACKUP_TABLES,
  type BackupRow,
  type BackupTables,
} from "@/utils/backup";
import { toBarcodeKey } from "@/utils/barcode-product";
import { getTodayDateKey } from "@/utils/date";
import { alignProfileGoal, resolveGoal } from "@/utils/goal";
import {
  estimatePastGoal,
  getFirstRecordedKey,
  getMissingGoalRecords,
  type GoalRecord,
} from "@/utils/goal-history";
import { calculateNutritionTargets, DEFAULT_GOAL_PACE } from "@/utils/nutrition";
import { computeMyFoods, type MyFoodsSummary } from "@/utils/my-foods";
import { CUSTOM_QUICK_FOODS_STORAGE_KEY } from "@/utils/quick-foods";
import { REMINDER_SETTINGS_STORAGE_KEY } from "@/utils/reminders";
import { continuePlan } from "@/utils/target-review";

function applyFoodLogPatch(current: FoodLog, patch: FoodLogUpdateInput): FoodLog {
  return {
    ...current,
    mealType: patch.mealType ?? current.mealType,
    foodName:
      patch.foodName !== undefined
        ? patch.foodName.trim() || current.foodName
        : current.foodName,
    portionLabel:
      patch.portionLabel !== undefined
        ? patch.portionLabel.trim() || current.portionLabel
        : current.portionLabel,
    calories:
      patch.calories !== undefined && Number.isFinite(patch.calories)
        ? Math.max(0, Math.round(patch.calories))
        : current.calories,
    proteinG:
      patch.proteinG !== undefined && Number.isFinite(patch.proteinG)
        ? Math.max(0, Math.round(patch.proteinG * 10) / 10)
        : current.proteinG,
    carbsG:
      patch.carbsG !== undefined && Number.isFinite(patch.carbsG)
        ? Math.max(0, Math.round(patch.carbsG * 10) / 10)
        : current.carbsG,
    fatG:
      patch.fatG !== undefined && Number.isFinite(patch.fatG)
        ? Math.max(0, Math.round(patch.fatG * 10) / 10)
        : current.fatG,
  };
}

export interface SwabogaRepository {
  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;
  getProfile(): Promise<UserProfile | null>;
  saveProfile(input: ProfileInput): Promise<UserProfile>;
  /** Oldest first. Also records a goal that is not in the history yet. */
  getGoalHistory(): Promise<GoalRecord[]>;
  /** Saves the goal the user had before the first recorded day. */
  setPastGoal(goal: GoalType): Promise<void>;
  getFoodLogsByDate(dateKey: string): Promise<FoodLog[]>;
  getRecentAndFrequentFoods(limit?: number): Promise<MyFoodsSummary>;
  addFoodLog(input: NewFoodLogInput): Promise<FoodLog>;
  updateFoodLog(id: number, patch: FoodLogUpdateInput): Promise<FoodLog | null>;
  deleteFoodLog(id: number): Promise<void>;
  getWaterByDate(dateKey: string): Promise<number>;
  adjustWaterByDate(dateKey: string, deltaMl: number): Promise<number>;
  getRecentTrends(dateKeys: string[]): Promise<DailyTrendPoint[]>;
  getTrendsInRange(
    startDateKey: string,
    endDateKey: string
  ): Promise<DailyTrendPoint[]>;
  getMonthlySummaries(yearMonthPrefix: string): Promise<DailyTrendPoint[]>;
  getAllLoggedDates(): Promise<string[]>;
  getWeightLogs(limit?: number): Promise<WeightLog[]>;
  addWeightLog(dateKey: string, weightKg: number): Promise<WeightLog>;
  getBarcodeProduct(barcode: string): Promise<BarcodeProduct | null>;
  saveBarcodeProduct(product: BarcodeProduct): Promise<void>;
}

const DB_NAME = "swaboga.db";

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL,
    gender TEXT NOT NULL,
    age INTEGER NOT NULL,
    height_cm REAL NOT NULL,
    weight_kg REAL NOT NULL,
    target_weight_kg REAL NOT NULL,
    activity_level TEXT NOT NULL,
    goal TEXT NOT NULL,
    goal_pace TEXT,
    calorie_adjustment INTEGER,
    plan_since TEXT,
    bmr INTEGER NOT NULL,
    tdee INTEGER NOT NULL,
    daily_calories INTEGER NOT NULL,
    target_protein_g INTEGER NOT NULL,
    target_carbs_g INTEGER NOT NULL,
    target_fat_g INTEGER NOT NULL,
    daily_water_ml INTEGER NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS goal_history (
    date_key TEXT PRIMARY KEY,
    goal TEXT NOT NULL,
    daily_calories INTEGER NOT NULL,
    target_protein_g INTEGER NOT NULL,
    target_carbs_g INTEGER NOT NULL,
    target_fat_g INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS food_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date_key TEXT NOT NULL,
    meal_type TEXT NOT NULL,
    food_name TEXT NOT NULL,
    portion_label TEXT NOT NULL,
    calories REAL NOT NULL,
    protein_g REAL NOT NULL,
    carbs_g REAL NOT NULL,
    fat_g REAL NOT NULL,
    source TEXT NOT NULL DEFAULT 'manual',
    notes TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_food_logs_date_key ON food_logs (date_key);

  CREATE TABLE IF NOT EXISTS water_logs (
    date_key TEXT PRIMARY KEY,
    amount_ml INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS weight_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date_key TEXT NOT NULL,
    weight_kg REAL NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS barcode_products (
    barcode TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    portion_label TEXT NOT NULL,
    calories REAL NOT NULL,
    protein_g REAL NOT NULL,
    carbs_g REAL NOT NULL,
    fat_g REAL NOT NULL,
    updated_at TEXT NOT NULL
  );
`;

function mergeAggregateRows(
  foodAgg: readonly {
    date_key: string;
    total_calories: number;
    total_protein_g: number;
    total_carbs_g: number;
    total_fat_g: number;
  }[],
  waterRows: readonly { date_key: string; amount_ml: number }[]
): DailyTrendPoint[] {
  const map = new Map<string, DailyTrendPoint>();
  for (const row of foodAgg) {
    map.set(row.date_key, {
      dateKey: row.date_key,
      totalCalories: Math.round(row.total_calories),
      totalProteinG: Math.round(row.total_protein_g * 10) / 10,
      totalCarbsG: Math.round(row.total_carbs_g * 10) / 10,
      totalFatG: Math.round(row.total_fat_g * 10) / 10,
      waterMl: 0,
    });
  }
  for (const w of waterRows) {
    const existing = map.get(w.date_key);
    if (existing) {
      existing.waterMl = w.amount_ml;
    } else {
      map.set(w.date_key, {
        dateKey: w.date_key,
        totalCalories: 0,
        totalProteinG: 0,
        totalCarbsG: 0,
        totalFatG: 0,
        waterMl: w.amount_ml,
      });
    }
  }
  return Array.from(map.values());
}

interface ProfileRow {
  id: number;
  name: string;
  gender: "male" | "female";
  age: number;
  height_cm: number;
  weight_kg: number;
  target_weight_kg: number;
  activity_level: UserProfile["activityLevel"];
  goal: UserProfile["goal"];
  /** Null in profiles saved before 1.5.0. */
  goal_pace: UserProfile["goalPace"] | null;
  calorie_adjustment: number | null;
  plan_since: string | null;
  bmr: number;
  tdee: number;
  daily_calories: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
  daily_water_ml: number;
  updated_at: string;
}

interface GoalHistoryRow {
  date_key: string;
  goal: GoalType;
  daily_calories: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
}

interface FoodLogRow {
  id: number;
  date_key: string;
  meal_type: MealType;
  food_name: string;
  portion_label: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  source: FoodSource;
  notes: string | null;
  created_at: string;
}

interface WeightLogRow {
  id: number;
  date_key: string;
  weight_kg: number;
  created_at: string;
}

interface BarcodeProductRow {
  barcode: string;
  name: string;
  portion_label: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

function mapProfileRow(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    name: row.name,
    gender: row.gender,
    age: row.age,
    heightCm: row.height_cm,
    weightKg: row.weight_kg,
    targetWeightKg: row.target_weight_kg,
    activityLevel: row.activity_level,
    goal: row.goal,
    goalPace: row.goal_pace ?? DEFAULT_GOAL_PACE,
    calorieAdjustment: row.calorie_adjustment ?? 0,
    planSince: row.plan_since,
    bmr: row.bmr,
    tdee: row.tdee,
    dailyCalories: row.daily_calories,
    targetProteinG: row.target_protein_g,
    targetCarbsG: row.target_carbs_g,
    targetFatG: row.target_fat_g,
    dailyWaterMl: row.daily_water_ml,
    updatedAt: row.updated_at,
  };
}

/** What a save really stores: the goal that fits the weights, and the plan it continues. */
function withPlan(previous: UserProfile | null, profileInput: ProfileInput) {
  const input = {
    ...profileInput,
    goal: resolveGoal(
      profileInput.goal,
      profileInput.weightKg,
      profileInput.targetWeightKg
    ),
  };
  return { ...input, ...continuePlan(previous, input, getTodayDateKey()) };
}

function mapFoodLogRow(row: FoodLogRow): FoodLog {
  return {
    id: row.id,
    dateKey: row.date_key,
    mealType: row.meal_type,
    foodName: row.food_name,
    portionLabel: row.portion_label,
    calories: row.calories,
    proteinG: row.protein_g,
    carbsG: row.carbs_g,
    fatG: row.fat_g,
    source: row.source,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
  };
}

function mapWeightLogRow(row: WeightLogRow): WeightLog {
  return {
    id: row.id,
    dateKey: row.date_key,
    weightKg: row.weight_kg,
    createdAt: row.created_at,
  };
}

function mapGoalHistoryRow(row: GoalHistoryRow): GoalRecord {
  return {
    dateKey: row.date_key,
    goal: row.goal,
    dailyCalories: row.daily_calories,
    targetProteinG: row.target_protein_g,
    targetCarbsG: row.target_carbs_g,
    targetFatG: row.target_fat_g,
  };
}

function createSqliteRepository(db: SQLite.SQLiteDatabase): SwabogaRepository {
  const readGoalHistory = async () => {
    const rows = await db.getAllAsync<GoalHistoryRow>(
      "SELECT * FROM goal_history ORDER BY date_key"
    );
    return rows.map(mapGoalHistoryRow);
  };

  const writeGoalRecord = (record: GoalRecord) =>
    db.runAsync(
      `INSERT OR REPLACE INTO goal_history (
        date_key, goal, daily_calories, target_protein_g, target_carbs_g, target_fat_g
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        record.dateKey,
        record.goal,
        record.dailyCalories,
        record.targetProteinG,
        record.targetCarbsG,
        record.targetFatG,
      ]
    );

  const updateGoalHistory = async () => {
    const records = await readGoalHistory();
    const row = await db.getFirstAsync<ProfileRow>(
      "SELECT * FROM user_profile WHERE id = 1"
    );
    if (!row) return records;
    const saved = mapProfileRow(row);
    const missing = getMissingGoalRecords(
      records,
      saved,
      alignProfileGoal(saved),
      getTodayDateKey()
    );
    if (missing.length === 0) return records;
    for (const record of missing) await writeGoalRecord(record);
    return readGoalHistory();
  };

  return {
    async getSetting(key) {
      const row = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM app_settings WHERE key = ?",
        [key]
      );
      return row?.value ?? null;
    },

    async setSetting(key, value) {
      await db.runAsync(
        `INSERT INTO app_settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        [key, value]
      );
    },

    async getProfile() {
      const row = await db.getFirstAsync<ProfileRow>(
        "SELECT * FROM user_profile WHERE id = 1"
      );
      return row ? alignProfileGoal(mapProfileRow(row)) : null;
    },

    getGoalHistory: updateGoalHistory,

    async setPastGoal(goal) {
      const firstKey = getFirstRecordedKey(await updateGoalHistory());
      const profile = await this.getProfile();
      if (!profile || !firstKey) return;
      const weightLogs = await db.getAllAsync<WeightLogRow>(
        "SELECT * FROM weight_logs ORDER BY date_key, id"
      );
      await writeGoalRecord(
        estimatePastGoal(
          goal,
          profile,
          weightLogs.map(mapWeightLogRow),
          firstKey
        )
      );
    },

    async saveProfile(profileInput) {
      // The profile about to be replaced may not be in the history yet.
      await updateGoalHistory();
      const { planSince, ...input } = withPlan(
        await this.getProfile(),
        profileInput
      );
      const targets = calculateNutritionTargets(input);
      const now = new Date().toISOString();

      await db.runAsync(
        `INSERT INTO user_profile (
          id, name, gender, age, height_cm, weight_kg, target_weight_kg,
          activity_level, goal, goal_pace, calorie_adjustment, plan_since,
          bmr, tdee, daily_calories,
          target_protein_g, target_carbs_g, target_fat_g, daily_water_ml, updated_at
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          gender = excluded.gender,
          age = excluded.age,
          height_cm = excluded.height_cm,
          weight_kg = excluded.weight_kg,
          target_weight_kg = excluded.target_weight_kg,
          activity_level = excluded.activity_level,
          goal = excluded.goal,
          goal_pace = excluded.goal_pace,
          calorie_adjustment = excluded.calorie_adjustment,
          plan_since = excluded.plan_since,
          bmr = excluded.bmr,
          tdee = excluded.tdee,
          daily_calories = excluded.daily_calories,
          target_protein_g = excluded.target_protein_g,
          target_carbs_g = excluded.target_carbs_g,
          target_fat_g = excluded.target_fat_g,
          daily_water_ml = excluded.daily_water_ml,
          updated_at = excluded.updated_at`,
        [
          input.name,
          input.gender,
          input.age,
          input.heightCm,
          input.weightKg,
          input.targetWeightKg,
          input.activityLevel,
          input.goal,
          input.goalPace,
          input.calorieAdjustment,
          planSince,
          targets.bmr,
          targets.tdee,
          targets.dailyCalories,
          targets.targetProteinG,
          targets.targetCarbsG,
          targets.targetFatG,
          targets.dailyWaterMl,
          now,
        ]
      );
      await updateGoalHistory();

      return {
        id: 1,
        ...input,
        ...targets,
        planSince,
        updatedAt: now,
      };
    },

    async getFoodLogsByDate(dateKey) {
      const rows = await db.getAllAsync<FoodLogRow>(
        "SELECT * FROM food_logs WHERE date_key = ? ORDER BY id DESC",
        [dateKey]
      );
      return rows.map(mapFoodLogRow);
    },

    async getRecentAndFrequentFoods(limit = 5) {
      const rows = await db.getAllAsync<FoodLogRow>(
        "SELECT * FROM food_logs ORDER BY id DESC LIMIT 400"
      );
      return computeMyFoods(rows.map(mapFoodLogRow), limit);
    },

    async addFoodLog(input) {
      const now = new Date().toISOString();
      const source = input.source ?? "manual";
      const result = await db.runAsync(
        `INSERT INTO food_logs (
          date_key, meal_type, food_name, portion_label,
          calories, protein_g, carbs_g, fat_g, source, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.dateKey,
          input.mealType,
          input.foodName,
          input.portionLabel,
          input.calories,
          input.proteinG,
          input.carbsG,
          input.fatG,
          source,
          input.notes ?? null,
          now,
        ]
      );

      return {
        id: result.lastInsertRowId,
        ...input,
        source,
        createdAt: now,
      };
    },

    async updateFoodLog(id, patch) {
      const existing = await db.getFirstAsync<FoodLogRow>(
        "SELECT * FROM food_logs WHERE id = ?",
        [id]
      );
      if (!existing) {
        return null;
      }

      const next = applyFoodLogPatch(mapFoodLogRow(existing), patch);

      await db.runAsync(
        `UPDATE food_logs
         SET meal_type = ?, food_name = ?, portion_label = ?, calories = ?, protein_g = ?, carbs_g = ?, fat_g = ?
         WHERE id = ?`,
        [
          next.mealType,
          next.foodName,
          next.portionLabel,
          next.calories,
          next.proteinG,
          next.carbsG,
          next.fatG,
          id,
        ]
      );

      return next;
    },

    async deleteFoodLog(id) {
      await db.runAsync("DELETE FROM food_logs WHERE id = ?", [id]);
    },

    async getWaterByDate(dateKey) {
      const row = await db.getFirstAsync<{ amount_ml: number }>(
        "SELECT amount_ml FROM water_logs WHERE date_key = ?",
        [dateKey]
      );
      return row?.amount_ml ?? 0;
    },

    async adjustWaterByDate(dateKey, deltaMl) {
      const now = new Date().toISOString();

      await db.runAsync(
        `INSERT INTO water_logs (date_key, amount_ml, updated_at)
         VALUES (?, MAX(0, ?), ?)
         ON CONFLICT(date_key) DO UPDATE SET
           amount_ml = MAX(0, amount_ml + ?),
           updated_at = excluded.updated_at`,
        [dateKey, deltaMl, now, deltaMl]
      );

      return this.getWaterByDate(dateKey);
    },

    async getRecentTrends(dateKeys) {
      if (dateKeys.length === 0) {
        return [];
      }
      const placeholders = dateKeys.map(() => "?").join(", ");
      const foodAgg = await db.getAllAsync<{
        date_key: string;
        total_calories: number;
        total_protein_g: number;
        total_carbs_g: number;
        total_fat_g: number;
      }>(
        `SELECT
          date_key,
          COALESCE(SUM(calories), 0) AS total_calories,
          COALESCE(SUM(protein_g), 0) AS total_protein_g,
          COALESCE(SUM(carbs_g), 0) AS total_carbs_g,
          COALESCE(SUM(fat_g), 0) AS total_fat_g
        FROM food_logs
        WHERE date_key IN (${placeholders})
        GROUP BY date_key`,
        dateKeys
      );

      const waterRows = await db.getAllAsync<{
        date_key: string;
        amount_ml: number;
      }>(
        `SELECT date_key, amount_ml FROM water_logs WHERE date_key IN (${placeholders})`,
        dateKeys
      );

      const foodByDate = new Map(foodAgg.map((row) => [row.date_key, row]));
      const waterByDate = new Map(
        waterRows.map((row) => [row.date_key, row.amount_ml])
      );

      return dateKeys.map((dateKey) => {
        const food = foodByDate.get(dateKey);
        return {
          dateKey,
          totalCalories: Math.round(food?.total_calories ?? 0),
          totalProteinG: Math.round((food?.total_protein_g ?? 0) * 10) / 10,
          totalCarbsG: Math.round((food?.total_carbs_g ?? 0) * 10) / 10,
          totalFatG: Math.round((food?.total_fat_g ?? 0) * 10) / 10,
          waterMl: waterByDate.get(dateKey) ?? 0,
        };
      });
    },

    async getTrendsInRange(startDateKey, endDateKey) {
      const foodAgg = await db.getAllAsync<{
        date_key: string;
        total_calories: number;
        total_protein_g: number;
        total_carbs_g: number;
        total_fat_g: number;
      }>(
        `SELECT
          date_key,
          COALESCE(SUM(calories), 0) AS total_calories,
          COALESCE(SUM(protein_g), 0) AS total_protein_g,
          COALESCE(SUM(carbs_g), 0) AS total_carbs_g,
          COALESCE(SUM(fat_g), 0) AS total_fat_g
        FROM food_logs
        WHERE date_key >= ? AND date_key <= ?
        GROUP BY date_key
        ORDER BY date_key ASC`,
        [startDateKey, endDateKey]
      );

      const waterRows = await db.getAllAsync<{
        date_key: string;
        amount_ml: number;
      }>(
        "SELECT date_key, amount_ml FROM water_logs WHERE date_key >= ? AND date_key <= ?",
        [startDateKey, endDateKey]
      );

      return mergeAggregateRows(foodAgg, waterRows);
    },

    async getMonthlySummaries(yearMonthPrefix) {
      const likePattern = `${yearMonthPrefix}-%`;
      const foodAgg = await db.getAllAsync<{
        date_key: string;
        total_calories: number;
        total_protein_g: number;
        total_carbs_g: number;
        total_fat_g: number;
      }>(
        `SELECT
          date_key,
          COALESCE(SUM(calories), 0) AS total_calories,
          COALESCE(SUM(protein_g), 0) AS total_protein_g,
          COALESCE(SUM(carbs_g), 0) AS total_carbs_g,
          COALESCE(SUM(fat_g), 0) AS total_fat_g
        FROM food_logs
        WHERE date_key LIKE ?
        GROUP BY date_key`,
        [likePattern]
      );

      const waterRows = await db.getAllAsync<{
        date_key: string;
        amount_ml: number;
      }>(
        "SELECT date_key, amount_ml FROM water_logs WHERE date_key LIKE ?",
        [likePattern]
      );

      return mergeAggregateRows(foodAgg, waterRows);
    },

    async getAllLoggedDates() {
      const rows = await db.getAllAsync<{ date_key: string }>(
        "SELECT DISTINCT date_key FROM food_logs ORDER BY date_key DESC"
      );
      return rows.map((r) => r.date_key);
    },

    async getWeightLogs(limit = 10) {
      const rows = await db.getAllAsync<WeightLogRow>(
        "SELECT * FROM weight_logs ORDER BY date_key DESC, id DESC LIMIT ?",
        [limit]
      );
      return rows.map(mapWeightLogRow);
    },

    async addWeightLog(dateKey, weightKg) {
      const now = new Date().toISOString();
      const result = await db.runAsync(
        "INSERT INTO weight_logs (date_key, weight_kg, created_at) VALUES (?, ?, ?)",
        [dateKey, weightKg, now]
      );

      return {
        id: result.lastInsertRowId,
        dateKey,
        weightKg,
        createdAt: now,
      };
    },

    async getBarcodeProduct(barcode) {
      const row = await db.getFirstAsync<BarcodeProductRow>(
        "SELECT * FROM barcode_products WHERE barcode = ?",
        [toBarcodeKey(barcode)]
      );
      if (!row) return null;
      return {
        barcode,
        name: row.name,
        brand: null,
        portionLabel: row.portion_label,
        calories: row.calories,
        proteinG: row.protein_g,
        carbsG: row.carbs_g,
        fatG: row.fat_g,
        basis: "serving",
        macrosComplete: true,
      };
    },

    async saveBarcodeProduct(product) {
      await db.runAsync(
        `INSERT INTO barcode_products (
          barcode, name, portion_label, calories, protein_g, carbs_g, fat_g, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(barcode) DO UPDATE SET
          name = excluded.name,
          portion_label = excluded.portion_label,
          calories = excluded.calories,
          protein_g = excluded.protein_g,
          carbs_g = excluded.carbs_g,
          fat_g = excluded.fat_g,
          updated_at = excluded.updated_at`,
        [
          toBarcodeKey(product.barcode),
          product.name,
          product.portionLabel,
          product.calories,
          product.proteinG,
          product.carbsG,
          product.fatG,
          new Date().toISOString(),
        ]
      );
    },
  };
}

interface WebSnapshot {
  settings: Record<string, string>;
  profile: UserProfile | null;
  goalHistory: GoalRecord[];
  foodLogs: FoodLog[];
  waterByDate: Record<string, number>;
  weightLogs: WeightLog[];
  barcodeProducts: Record<string, BarcodeProduct>;
  nextId: number;
}

const WEB_FALLBACK_KEY = "swaboga_web_fallback_v1";

/**
 * Fallback used strictly on Web when browser COOP/COEP headers or OPFS
 * prevent SQLite WASM initialization.
 */
function createWebStorageFallbackRepository(): SwabogaRepository {
  const read = (): WebSnapshot => {
    try {
      const raw = globalThis.localStorage?.getItem(WEB_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WebSnapshot>;
        return {
          settings: parsed.settings ?? {},
          profile: parsed.profile ?? null,
          goalHistory: parsed.goalHistory ?? [],
          foodLogs: parsed.foodLogs ?? [],
          waterByDate: parsed.waterByDate ?? {},
          weightLogs: parsed.weightLogs ?? [],
          barcodeProducts: parsed.barcodeProducts ?? {},
          nextId: parsed.nextId ?? 1,
        };
      }
    } catch {
      // Ignore malformed storage and return clean initial snapshot.
    }
    return {
      settings: {},
      profile: null,
      goalHistory: [],
      foodLogs: [],
      waterByDate: {},
      weightLogs: [],
      barcodeProducts: {},
      nextId: 1,
    };
  };

  const write = (snapshot: WebSnapshot) => {
    try {
      globalThis.localStorage?.setItem(
        WEB_FALLBACK_KEY,
        JSON.stringify(snapshot)
      );
    } catch {
      // Ignore quota errors in restricted web contexts.
    }
  };

  const putGoalRecords = (data: WebSnapshot, records: GoalRecord[]) => {
    const byDate = new Map(
      [...data.goalHistory, ...records].map((item) => [item.dateKey, item])
    );
    data.goalHistory = [...byDate.values()].sort((a, b) =>
      a.dateKey < b.dateKey ? -1 : 1
    );
  };

  const toCurrentProfile = (profile: UserProfile) =>
    alignProfileGoal({
      ...profile,
      goalPace: profile.goalPace ?? DEFAULT_GOAL_PACE,
      calorieAdjustment: profile.calorieAdjustment ?? 0,
      planSince: profile.planSince ?? null,
    });

  const updateGoalHistory = (data: WebSnapshot) => {
    if (!data.profile) return;
    putGoalRecords(
      data,
      getMissingGoalRecords(
        data.goalHistory,
        data.profile,
        toCurrentProfile(data.profile),
        getTodayDateKey()
      )
    );
  };

  return {
    async getSetting(key) {
      return read().settings[key] ?? null;
    },
    async setSetting(key, value) {
      const data = read();
      data.settings[key] = value;
      write(data);
    },
    async getProfile() {
      const { profile } = read();
      return profile && toCurrentProfile(profile);
    },
    async getGoalHistory() {
      const data = read();
      updateGoalHistory(data);
      write(data);
      return data.goalHistory;
    },
    async setPastGoal(goal) {
      const data = read();
      updateGoalHistory(data);
      const firstKey = getFirstRecordedKey(data.goalHistory);
      if (!data.profile || !firstKey) return;
      const profile = toCurrentProfile(data.profile);
      putGoalRecords(data, [
        estimatePastGoal(goal, profile, data.weightLogs, firstKey),
      ]);
      write(data);
    },
    async saveProfile(profileInput) {
      const data = read();
      updateGoalHistory(data);
      const input = withPlan(
        data.profile && toCurrentProfile(data.profile),
        profileInput
      );
      const targets = calculateNutritionTargets(input);
      const profile: UserProfile = {
        id: 1,
        ...input,
        ...targets,
        updatedAt: new Date().toISOString(),
      };
      data.profile = profile;
      updateGoalHistory(data);
      write(data);
      return profile;
    },
    async getFoodLogsByDate(dateKey) {
      return read()
        .foodLogs.filter((item) => item.dateKey === dateKey)
        .sort((a, b) => b.id - a.id);
    },
    async getRecentAndFrequentFoods(limit = 5) {
      return computeMyFoods(read().foodLogs, limit);
    },
    async addFoodLog(input) {
      const data = read();
      const entry: FoodLog = {
        id: data.nextId++,
        ...input,
        source: input.source ?? "manual",
        createdAt: new Date().toISOString(),
      };
      data.foodLogs.push(entry);
      write(data);
      return entry;
    },
    async updateFoodLog(id, patch) {
      const data = read();
      const idx = data.foodLogs.findIndex((item) => item.id === id);
      if (idx === -1) {
        return null;
      }
      const updated = applyFoodLogPatch(data.foodLogs[idx], patch);
      data.foodLogs[idx] = updated;
      write(data);
      return updated;
    },
    async deleteFoodLog(id) {
      const data = read();
      data.foodLogs = data.foodLogs.filter((item) => item.id !== id);
      write(data);
    },
    async getWaterByDate(dateKey) {
      return read().waterByDate[dateKey] ?? 0;
    },
    async adjustWaterByDate(dateKey, deltaMl) {
      const data = read();
      const next = Math.max(0, (data.waterByDate[dateKey] ?? 0) + deltaMl);
      data.waterByDate[dateKey] = next;
      write(data);
      return next;
    },
    async getRecentTrends(dateKeys) {
      const data = read();
      return dateKeys.map((dateKey) => {
        const items = data.foodLogs.filter((item) => item.dateKey === dateKey);
        return {
          dateKey,
          totalCalories: Math.round(
            items.reduce((sum, item) => sum + item.calories, 0)
          ),
          totalProteinG:
            Math.round(
              items.reduce((sum, item) => sum + item.proteinG, 0) * 10
            ) / 10,
          totalCarbsG:
            Math.round(
              items.reduce((sum, item) => sum + item.carbsG, 0) * 10
            ) / 10,
          totalFatG:
            Math.round(items.reduce((sum, item) => sum + item.fatG, 0) * 10) /
            10,
          waterMl: data.waterByDate[dateKey] ?? 0,
        };
      });
    },
    async getTrendsInRange(startDateKey, endDateKey) {
      const data = read();
      const dateSet = new Set<string>();
      for (const item of data.foodLogs) {
        if (item.dateKey >= startDateKey && item.dateKey <= endDateKey) {
          dateSet.add(item.dateKey);
        }
      }
      for (const dateKey of Object.keys(data.waterByDate)) {
        if (dateKey >= startDateKey && dateKey <= endDateKey) {
          dateSet.add(dateKey);
        }
      }
      return Array.from(dateSet)
        .sort()
        .map((dateKey) => {
          const items = data.foodLogs.filter((item) => item.dateKey === dateKey);
          return {
            dateKey,
            totalCalories: Math.round(
              items.reduce((sum, item) => sum + item.calories, 0)
            ),
            totalProteinG:
              Math.round(
                items.reduce((sum, item) => sum + item.proteinG, 0) * 10
              ) / 10,
            totalCarbsG:
              Math.round(
                items.reduce((sum, item) => sum + item.carbsG, 0) * 10
              ) / 10,
            totalFatG:
              Math.round(
                items.reduce((sum, item) => sum + item.fatG, 0) * 10
              ) / 10,
            waterMl: data.waterByDate[dateKey] ?? 0,
          };
        });
    },
    async getMonthlySummaries(yearMonthPrefix) {
      const data = read();
      const dateSet = new Set<string>();
      for (const item of data.foodLogs) {
        if (item.dateKey.startsWith(`${yearMonthPrefix}-`)) {
          dateSet.add(item.dateKey);
        }
      }
      for (const dateKey of Object.keys(data.waterByDate)) {
        if (dateKey.startsWith(`${yearMonthPrefix}-`)) {
          dateSet.add(dateKey);
        }
      }
      return Array.from(dateSet).map((dateKey) => {
        const items = data.foodLogs.filter((item) => item.dateKey === dateKey);
        return {
          dateKey,
          totalCalories: Math.round(
            items.reduce((sum, item) => sum + item.calories, 0)
          ),
          totalProteinG:
            Math.round(
              items.reduce((sum, item) => sum + item.proteinG, 0) * 10
            ) / 10,
          totalCarbsG:
            Math.round(
              items.reduce((sum, item) => sum + item.carbsG, 0) * 10
            ) / 10,
          totalFatG:
            Math.round(items.reduce((sum, item) => sum + item.fatG, 0) * 10) /
            10,
          waterMl: data.waterByDate[dateKey] ?? 0,
        };
      });
    },
    async getAllLoggedDates() {
      const data = read();
      const set = new Set(data.foodLogs.map((item) => item.dateKey));
      return Array.from(set).sort((a, b) => b.localeCompare(a));
    },
    async getWeightLogs(limit = 10) {
      return read()
        .weightLogs.slice()
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey) || b.id - a.id)
        .slice(0, limit);
    },
    async addWeightLog(dateKey, weightKg) {
      const data = read();
      const entry: WeightLog = {
        id: data.nextId++,
        dateKey,
        weightKg,
        createdAt: new Date().toISOString(),
      };
      data.weightLogs.push(entry);
      write(data);
      return entry;
    },
    async getBarcodeProduct(barcode) {
      const saved = read().barcodeProducts[toBarcodeKey(barcode)];
      return saved ? { ...saved, barcode } : null;
    },
    async saveBarcodeProduct(product) {
      const data = read();
      data.barcodeProducts[toBarcodeKey(product.barcode)] = product;
      write(data);
    },
  };
}

let repositoryPromise: Promise<SwabogaRepository> | null = null;

/** Settings that belong to the user. The rest is about this phone only. */
const BACKED_UP_SETTINGS = [
  REMINDER_SETTINGS_STORAGE_KEY,
  CUSTOM_QUICK_FOODS_STORAGE_KEY,
];

async function openBackupDatabase(): Promise<SQLite.SQLiteDatabase> {
  await getSwabogaRepository();
  return SQLite.openDatabaseAsync(DB_NAME);
}

export async function exportTables(): Promise<BackupTables> {
  const db = await openBackupDatabase();
  const tables = {} as BackupTables;
  // One transaction, so all tables come from the same moment.
  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const table of BACKUP_TABLES) {
      const columns = BACKUP_COLUMNS[table];
      const rows = await tx.getAllAsync<BackupRow>(
        `SELECT ${columns.join(", ")} FROM ${table} ORDER BY ${columns[0]}`
      );
      tables[table] =
        table === "app_settings"
          ? rows.filter((row) => BACKED_UP_SETTINGS.includes(String(row.key)))
          : rows;
    }
  });
  return tables;
}

/** Replaces the user's data on this phone. Changes nothing when it fails. */
export async function importTables(tables: BackupTables): Promise<void> {
  const db = await openBackupDatabase();
  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const table of BACKUP_TABLES) {
      const columns = BACKUP_COLUMNS[table];
      if (table === "app_settings") {
        await tx.runAsync(
          `DELETE FROM app_settings WHERE key IN (${BACKED_UP_SETTINGS.map(() => "?").join(", ")})`,
          BACKED_UP_SETTINGS
        );
      } else {
        await tx.runAsync(`DELETE FROM ${table}`);
      }
      const insert = await tx.prepareAsync(
        `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`
      );
      try {
        for (const row of tables[table] ?? []) {
          if (
            table === "app_settings" &&
            !BACKED_UP_SETTINGS.includes(String(row.key))
          ) {
            continue;
          }
          await insert.executeAsync(columns.map((column) => row[column] ?? null));
        }
      } finally {
        await insert.finalizeAsync();
      }
    }
  });
}

/** Adds what databases made by an older version do not have yet. */
async function addMissingColumns(db: SQLite.SQLiteDatabase): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(user_profile)"
  );
  const added = [
    ["goal_pace", "TEXT"],
    ["calorie_adjustment", "INTEGER"],
    ["plan_since", "TEXT"],
  ];
  for (const [name, type] of added) {
    if (columns.some((column) => column.name === name)) continue;
    await db.execAsync(`ALTER TABLE user_profile ADD COLUMN ${name} ${type}`);
  }
}

export function getSwabogaRepository(): Promise<SwabogaRepository> {
  if (repositoryPromise) {
    return repositoryPromise;
  }

  repositoryPromise = (async () => {
    try {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync(SCHEMA_SQL);
      await addMissingColumns(db);
      return createSqliteRepository(db);
    } catch (error) {
      if (Platform.OS === "web") {
        console.warn(
          "SQLite Web tidak tersedia di konteks browser ini, beralih ke localStorage:",
          error
        );
        return createWebStorageFallbackRepository();
      }
      // Let the next call open the database again instead of reusing this failure.
      repositoryPromise = null;
      throw error;
    }
  })();

  return repositoryPromise;
}
