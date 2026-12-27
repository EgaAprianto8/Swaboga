export type Gender = "male" | "female";

export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";

export type GoalType = "lose" | "maintain" | "gain";

/** How fast the weight should move towards the target. */
export type GoalPace = "slow" | "medium" | "fast";

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export type FoodSource =
  | "manual"
  | "preset"
  | "tkpi"
  | "barcode"
  | "scan"
  | "ai_text";

export interface ProfileInput {
  name: string;
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
  goalPace: GoalPace;
  /** Daily calories added to the estimated need after comparing it with the weights. */
  calorieAdjustment: number;
}

export interface CalorieTargetBreakdown {
  bmr: number;
  tdee: number;
  dailyCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  dailyWaterMl: number;
}

export interface UserProfile extends ProfileInput, CalorieTargetBreakdown {
  id: number;
  /** Day the current plan started. Null until the first save since 1.5.0. */
  planSince: string | null;
  updatedAt: string;
}

export interface NewFoodLogInput {
  dateKey: string;
  mealType: MealType;
  foodName: string;
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  source?: FoodSource;
  notes?: string;
}

export interface FoodLog extends NewFoodLogInput {
  id: number;
  source: FoodSource;
  createdAt: string;
}

export interface FoodLogUpdateInput {
  mealType?: MealType;
  foodName?: string;
  portionLabel?: string;
  calories?: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
}

export interface BarcodeProduct {
  barcode: string;
  name: string;
  brand: string | null;
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  basis: "serving" | "100g";
  /** False when the source listed calories but not all three macros. */
  macrosComplete: boolean;
}

export interface QuickFoodCandidate {
  foodName: string;
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  source: FoodSource;
  useCount: number;
  lastUsedAt: string;
}

export interface WeightLog {
  id: number;
  dateKey: string;
  weightKg: number;
  createdAt: string;
}

export interface DailyTrendPoint {
  dateKey: string;
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  waterMl: number;
}

export interface DailySummary {
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  waterMl: number;
  remainingCalories: number;
}

export type ReminderSlotId = "breakfast" | "lunch" | "dinner" | "water";

export interface MealReminderSchedule {
  id: ReminderSlotId;
  label: string;
  description: string;
  hour: number;
  minute: number;
  enabled: boolean;
  mealType?: MealType;
}

export interface ReminderSettings {
  enabled: boolean;
  schedules: MealReminderSchedule[];
}
