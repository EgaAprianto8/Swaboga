import type {
  ActivityLevel,
  CalorieTargetBreakdown,
  DailySummary,
  FoodLog,
  GoalPace,
  GoalType,
  MealType,
  ProfileInput,
  UserProfile,
} from "../types/nutrition";

export interface ActivityOption {
  value: ActivityLevel;
  label: string;
  description: string;
  multiplier: number;
}

export const ACTIVITY_OPTIONS: readonly ActivityOption[] = [
  {
    value: "sedentary",
    label: "Santai",
    description: "Kerja di meja, jarang olahraga",
    multiplier: 1.2,
  },
  {
    value: "light",
    label: "Ringan",
    description: "Jalan kaki atau olahraga 1–3 kali seminggu",
    multiplier: 1.375,
  },
  {
    value: "moderate",
    label: "Sedang",
    description: "Olahraga 3–5 kali seminggu",
    multiplier: 1.55,
  },
  {
    value: "active",
    label: "Aktif",
    description: "Latihan berat 6–7 kali seminggu",
    multiplier: 1.725,
  },
  {
    value: "very_active",
    label: "Sangat aktif",
    description: "Kerja fisik berat atau latihan 2 kali sehari",
    multiplier: 1.9,
  },
] as const;

export interface GoalOption {
  value: GoalType;
  label: string;
  description: string;
}

export const GOAL_OPTIONS: readonly GoalOption[] = [
  {
    value: "lose",
    label: "Turunkan berat",
    description: "Makan di bawah kebutuhan harian",
  },
  {
    value: "maintain",
    label: "Jaga berat",
    description: "Sesuai kebutuhan harian",
  },
  {
    value: "gain",
    label: "Naikkan berat",
    description: "Makan di atas kebutuhan harian",
  },
] as const;

export interface PaceOption {
  value: GoalPace;
  label: string;
  /** Share of body weight to lose or gain each week. */
  weeklyLoss: number;
  weeklyGain: number;
}

/**
 * Gains follow the 0.25-0.5% a week advised by Iraki et al. (2019). Losses stay
 * within the 0.5-1 kg a week that NICE gives as the most to aim for.
 */
export const PACE_OPTIONS: readonly PaceOption[] = [
  { value: "slow", label: "Santai", weeklyLoss: 0.0025, weeklyGain: 0.0025 },
  { value: "medium", label: "Sedang", weeklyLoss: 0.005, weeklyGain: 0.00375 },
  { value: "fast", label: "Cepat", weeklyLoss: 0.0075, weeklyGain: 0.005 },
] as const;

export const DEFAULT_GOAL_PACE: GoalPace = "medium";

/** Rough energy in one kilogram of body weight. */
export const KCAL_PER_KG = 7700;
const MAX_WEEKLY_LOSS_KG = 1;

export interface MealOption {
  value: MealType;
  label: string;
}

export const MEAL_OPTIONS: readonly MealOption[] = [
  { value: "breakfast", label: "Sarapan" },
  { value: "lunch", label: "Makan siang" },
  { value: "snack", label: "Camilan" },
  { value: "dinner", label: "Makan malam" },
] as const;

export interface QuickFoodPreset {
  name: string;
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/** Starter common Indonesian dishes before full TKPI offline catalog is added. */
export const QUICK_FOOD_PRESETS: readonly QuickFoodPreset[] = [
  {
    name: "Nasi Putih",
    portionLabel: "1 centong (150 g)",
    calories: 195,
    proteinG: 4,
    carbsG: 43,
    fatG: 0.4,
  },
  {
    name: "Telur Rebus",
    portionLabel: "1 butir (55 g)",
    calories: 78,
    proteinG: 6.5,
    carbsG: 0.6,
    fatG: 5.3,
  },
  {
    name: "Dada Ayam Panggang",
    portionLabel: "1 potong (100 g)",
    calories: 165,
    proteinG: 31,
    carbsG: 0,
    fatG: 3.6,
  },
  {
    name: "Tempe Goreng",
    portionLabel: "2 potong (80 g)",
    calories: 180,
    proteinG: 12,
    carbsG: 9,
    fatG: 11,
  },
  {
    name: "Tahu Kukus / Rebus",
    portionLabel: "2 potong (100 g)",
    calories: 76,
    proteinG: 8,
    carbsG: 1.9,
    fatG: 4.8,
  },
  {
    name: "Tumis Kangkung",
    portionLabel: "1 porsi (100 g)",
    calories: 92,
    proteinG: 2.8,
    carbsG: 5.5,
    fatG: 6.8,
  },
  {
    name: "Pisang Cavendish",
    portionLabel: "1 buah sedang (118 g)",
    calories: 105,
    proteinG: 1.3,
    carbsG: 27,
    fatG: 0.4,
  },
] as const;

function getActivityMultiplier(level: ActivityLevel): number {
  return (
    ACTIVITY_OPTIONS.find((item) => item.value === level)?.multiplier ?? 1.375
  );
}

/** Daily surplus, or deficit as a negative number, for the chosen pace. */
function getGoalOffset(
  goal: GoalType,
  pace: GoalPace,
  weightKg: number
): number {
  const option = PACE_OPTIONS.find((item) => item.value === pace);
  if (!option || goal === "maintain") return 0;
  const weeklyKg =
    goal === "lose"
      ? -Math.min(MAX_WEEKLY_LOSS_KG, weightKg * option.weeklyLoss)
      : weightKg * option.weeklyGain;
  return Math.round((weeklyKg * KCAL_PER_KG) / 7);
}

/**
 * Computes BMR (Mifflin-St Jeor), TDEE, daily calorie goal, macros, and water target.
 * Keeps minimum calories safe for deficit goals and bounds protein within realistic bounds.
 */
export function calculateNutritionTargets(
  input: ProfileInput
): CalorieTargetBreakdown {
  return calculateTargetsWithOffset(
    input,
    getGoalOffset(input.goal, input.goalPace, clampWeight(input.weightKg))
  );
}

function clampWeight(weightKg: number): number {
  return Math.max(30, Math.min(250, weightKg));
}

/** Same targets, with a given daily surplus or deficit. */
export function calculateTargetsWithOffset(
  input: ProfileInput,
  calorieOffset: number
): CalorieTargetBreakdown {
  const safeAge = Math.max(12, Math.min(100, input.age));
  const safeHeight = Math.max(100, Math.min(240, input.heightCm));
  const safeWeight = clampWeight(input.weightKg);

  const genderConstant = input.gender === "male" ? 5 : -161;
  const rawBmr =
    10 * safeWeight + 6.25 * safeHeight - 5 * safeAge + genderConstant;
  const bmr = Math.round(rawBmr);
  const tdee = Math.max(
    bmr,
    Math.round(rawBmr * getActivityMultiplier(input.activityLevel)) +
      input.calorieAdjustment
  );

  const rawTarget = tdee + calorieOffset;
  const minSafeFloor = input.gender === "male" ? 1400 : 1200;
  const dailyCalories =
    input.goal === "lose"
      ? Math.max(rawTarget, minSafeFloor)
      : Math.max(rawTarget, bmr);

  // Protein based on body weight (higher during deficit/gain), clamped to 18%-35% of calories.
  const proteinPerKg = input.goal === "maintain" ? 1.4 : 1.6;
  const rawProteinG = safeWeight * proteinPerKg;
  const minProteinG = (dailyCalories * 0.18) / 4;
  const maxProteinG = (dailyCalories * 0.35) / 4;
  const targetProteinG = Math.round(
    Math.min(maxProteinG, Math.max(minProteinG, rawProteinG))
  );

  // Fat ~27% of daily calories, carbs take remaining calorie budget.
  const targetFatG = Math.round((dailyCalories * 0.27) / 9);
  const remainingCaloriesForCarbs = Math.max(
    0,
    dailyCalories - targetProteinG * 4 - targetFatG * 9
  );
  const targetCarbsG = Math.round(remainingCaloriesForCarbs / 4);

  // Water target: ~35 ml per kg, rounded to nearest 250 ml with 1500 ml minimum.
  const rawWater = Math.max(1500, safeWeight * 35);
  const dailyWaterMl = Math.round(rawWater / 250) * 250;

  return {
    bmr,
    tdee,
    dailyCalories,
    targetProteinG,
    targetCarbsG,
    targetFatG,
    dailyWaterMl,
  };
}

export function summarizeDailyIntake(
  profile: UserProfile | null,
  logs: readonly FoodLog[],
  waterMl: number
): DailySummary {
  const totals = logs.reduce(
    (acc, log) => {
      acc.calories += log.calories;
      acc.proteinG += log.proteinG;
      acc.carbsG += log.carbsG;
      acc.fatG += log.fatG;
      return acc;
    },
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
  );

  const totalCalories = Math.round(totals.calories);
  const targetCalories = profile?.dailyCalories ?? 2000;

  return {
    totalCalories,
    totalProteinG: Math.round(totals.proteinG * 10) / 10,
    totalCarbsG: Math.round(totals.carbsG * 10) / 10,
    totalFatG: Math.round(totals.fatG * 10) / 10,
    waterMl,
    remainingCalories: targetCalories - totalCalories,
  };
}

export interface BmiSummary {
  bmi: number;
  label: "Kurus" | "Normal" | "Berlebih" | "Obesitas";
}

/** Thresholds follow Permenkes 41/2014 (Pedoman Gizi Seimbang) for adults. */
export function computeBmiSummary(weightKg: number, heightCm: number): BmiSummary {
  const safeHeightM = Math.max(1.0, heightCm / 100);
  const bmi = Math.round((weightKg / (safeHeightM * safeHeightM)) * 10) / 10;
  if (bmi < 18.5) return { bmi, label: "Kurus" };
  if (bmi <= 25) return { bmi, label: "Normal" };
  if (bmi <= 27) return { bmi, label: "Berlebih" };
  return { bmi, label: "Obesitas" };
}
