import type {
  DailyTrendPoint,
  ReminderSettings,
  UserProfile,
} from "../types/nutrition";
import { ON_TARGET_MIN_RATIO } from "../utils/calendar";
import { toLocalDateKey } from "../utils/date";
import { inferNextReminderLabel } from "../utils/reminders";
import {
  DEFAULT_WIDGET_SNAPSHOT,
  type SwabogaWidgetSnapshot,
  type WidgetCalorieState,
  type WidgetDayPhase,
} from "./swaboga-daily-widget.types";

export function inferWidgetDayPhase(now: Date = new Date()): WidgetDayPhase {
  const hour = now.getHours();
  if (hour >= 5 && hour < 11) return "pagi";
  if (hour >= 11 && hour < 18) return "siang";
  return "malam";
}

export function inferWidgetCalorieState(
  caloriesConsumed: number,
  targetCalories: number
): WidgetCalorieState {
  if (caloriesConsumed <= 0) return "empty";
  if (caloriesConsumed > targetCalories) return "over";
  if (caloriesConsumed >= targetCalories * ON_TARGET_MIN_RATIO) return "on_target";
  return "under";
}

/**
 * Builds an immutable, JSON-serializable snapshot consumed by Android Glance,
 * iOS WidgetKit, and the interactive SVG Home Widget card.
 */
export function buildSwabogaWidgetSnapshot(params: {
  profile: UserProfile | null;
  todayPoint: DailyTrendPoint | null | undefined;
  weeklyStreak: number;
  reminderSettings: ReminderSettings;
  now?: Date;
}): SwabogaWidgetSnapshot {
  const { profile, todayPoint, weeklyStreak, reminderSettings, now } = params;
  const targetCalories =
    profile?.dailyCalories ?? DEFAULT_WIDGET_SNAPSHOT.targetCalories;
  const targetProteinG =
    profile?.targetProteinG ?? DEFAULT_WIDGET_SNAPSHOT.targetProteinG;
  const targetWaterMl =
    profile?.dailyWaterMl ?? DEFAULT_WIDGET_SNAPSHOT.targetWaterMl;

  const caloriesConsumed = Math.round(todayPoint?.totalCalories ?? 0);
  const remainingCalories = Math.max(targetCalories - caloriesConsumed, 0);
  const excessCalories = Math.max(caloriesConsumed - targetCalories, 0);
  const caloriesProgress =
    targetCalories > 0
      ? Math.max(0, Math.min(1, caloriesConsumed / targetCalories))
      : 0;

  const waterMl = Math.round(todayPoint?.waterMl ?? 0);
  const waterProgress =
    targetWaterMl > 0 ? Math.max(0, Math.min(1, waterMl / targetWaterMl)) : 0;

  return {
    dateKey: toLocalDateKey(now ?? new Date()),
    profileName: profile?.name ?? DEFAULT_WIDGET_SNAPSHOT.profileName,
    caloriesConsumed,
    targetCalories,
    remainingCalories,
    excessCalories,
    caloriesProgress,
    calorieState: inferWidgetCalorieState(caloriesConsumed, targetCalories),
    dayPhase: inferWidgetDayPhase(now),
    proteinG: Math.round(todayPoint?.totalProteinG ?? 0),
    targetProteinG,
    carbsG: Math.round(todayPoint?.totalCarbsG ?? 0),
    fatG: Math.round(todayPoint?.totalFatG ?? 0),
    waterMl,
    targetWaterMl,
    waterProgress,
    weeklyStreak,
    nextReminderLabel: inferNextReminderLabel(reminderSettings, now),
  };
}
