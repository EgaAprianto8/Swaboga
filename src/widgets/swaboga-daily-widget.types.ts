export type WidgetDayPhase = "pagi" | "siang" | "malam";
export type WidgetCalorieState = "empty" | "under" | "on_target" | "over";

export interface SwabogaWidgetSnapshot {
  /** Local day (YYYY-MM-DD) the numbers belong to. */
  dateKey: string;
  profileName: string;
  caloriesConsumed: number;
  targetCalories: number;
  remainingCalories: number;
  excessCalories: number;
  caloriesProgress: number;
  calorieState: WidgetCalorieState;
  dayPhase: WidgetDayPhase;
  proteinG: number;
  targetProteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  targetWaterMl: number;
  waterProgress: number;
  weeklyStreak: number;
  nextReminderLabel: string;
}

export const SWABOGA_WIDGET_NAME = "KaloopDailyWidget";

export const DEFAULT_WIDGET_SNAPSHOT: SwabogaWidgetSnapshot = {
  dateKey: "",
  profileName: "Kaloop",
  caloriesConsumed: 0,
  targetCalories: 2000,
  remainingCalories: 2000,
  excessCalories: 0,
  caloriesProgress: 0,
  calorieState: "empty",
  dayPhase: "pagi",
  proteinG: 0,
  targetProteinG: 100,
  carbsG: 0,
  fatG: 0,
  waterMl: 0,
  targetWaterMl: 2000,
  waterProgress: 0,
  weeklyStreak: 0,
  nextReminderLabel: "Sarapan · 07:30",
};
