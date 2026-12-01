import type { DailyTrendPoint } from "../types/nutrition";
import { classifyCalendarDay } from "./calendar";

export interface WeeklyInsight {
  loggedDaysCount: number;
  onTargetDaysCount: number;
  avgCalories: number;
  avgProteinG: number;
  bestDay: DailyTrendPoint | null;
}

/**
 * Summarizes 7-day intake adherence and identifies the most on-target day
 * (closest to targetCalories, preferring days classified as on_target).
 */
export function computeWeeklyInsight(
  trends: readonly DailyTrendPoint[],
  targetCalories: number
): WeeklyInsight {
  const loggedDays = trends.filter((d) => d.totalCalories > 0);
  if (loggedDays.length === 0) {
    return {
      loggedDaysCount: 0,
      onTargetDaysCount: 0,
      avgCalories: 0,
      avgProteinG: 0,
      bestDay: null,
    };
  }

  const safeTarget = targetCalories > 0 ? targetCalories : 2000;
  let onTargetDaysCount = 0;
  let totalCal = 0;
  let totalProt = 0;
  let bestDay: DailyTrendPoint = loggedDays[0];
  let bestScore = Number.POSITIVE_INFINITY;

  for (const day of loggedDays) {
    totalCal += day.totalCalories;
    totalProt += day.totalProteinG;

    const status = classifyCalendarDay(day.totalCalories, safeTarget);
    if (status === "on_target") {
      onTargetDaysCount += 1;
    }

    const diff = Math.abs(day.totalCalories - safeTarget);
    const penalty = status === "on_target" ? 0 : 10000;
    const score = penalty + diff;
    if (
      score < bestScore ||
      (score === bestScore && day.dateKey > bestDay.dateKey)
    ) {
      bestScore = score;
      bestDay = day;
    }
  }

  return {
    loggedDaysCount: loggedDays.length,
    onTargetDaysCount,
    avgCalories: Math.round(totalCal / loggedDays.length),
    avgProteinG: Math.round((totalProt / loggedDays.length) * 10) / 10,
    bestDay,
  };
}
