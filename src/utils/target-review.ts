import type {
  DailyTrendPoint,
  GoalType,
  ProfileInput,
  UserProfile,
  WeightLog,
} from "../types/nutrition";
import { parseDateKey, shiftDateKey } from "./date";
import { findGoalOn, type GoalRecord } from "./goal-history";
import { formatWeight } from "./number";
import { calculateNutritionTargets, KCAL_PER_KG } from "./nutrition";

/** Remembers until when the notice on Beranda stays away. */
export const REVIEW_DISMISSED_STORAGE_KEY = "kaloop_target_review_dismissed";
const DISMISS_DAYS = 21;

/** A new diet first moves water and glycogen, so its first week says little. */
const SETTLING_DAYS = 7;
const MAX_WEEKS = 6;
const MIN_WEEKS = 3;
const MIN_WEIGH_INS_PER_WEEK = 2;
/**
 * Spread of a weekly average, from daily swings of about 0.5 kg (Hall & Chow 2011).
 * Weights of nearby days swing together, so more of them in a week add little.
 */
const WEEKLY_SPREAD_KG = 0.36;
/**
 * In simulated weigh-ins this wrongly flagged about 4% of plans that were on
 * course over 12 weeks. The usual factor of 2 flagged several times as many.
 */
const CERTAINTY = 2.5;
const MIN_GAP_KCAL = 150;
/** Losing faster than this is worth a warning. Below it, extra loss is often water. */
const FAST_LOSS_SHARE = 0.01;
const FAST_LOSS_KG = 1;

/** A day with less than this share of its target was probably not fully logged. */
const FULL_DAY_SHARE = 0.5;
const MIN_LOGGED_SHARE = 0.7;

const ADJUSTMENT_ROUNDING = 50;
// Small enough to be safe when the weights overstate the difference.
const MAX_ADJUSTMENT_STEP = 200;
const MAX_ADJUSTMENT = 500;

/** Most history a review looks at. */
export const REVIEW_HISTORY_DAYS = (MAX_WEEKS + 2) * 7;

/** Why the weight is off: too few food logs to tell, eating off target, or neither. */
export type ReviewCause = "logs" | "intake" | "burn";

export interface TargetReview {
  plannedWeeklyKg: number;
  actualWeeklyKg: number;
  loggedDays: number;
  totalDays: number;
  /** Of the fully logged days. */
  averageIntake: number;
  averageTarget: number;
  cause: ReviewCause;
  /** Correction that fits the weights, or null when changing the target is no answer. */
  suggestedAdjustment: number | null;
}

/** Keeps the correction and the start of the plan in step with a profile being saved. */
export function continuePlan(
  previous: UserProfile | null,
  input: ProfileInput,
  todayKey: string
): { calorieAdjustment: number; planSince: string } {
  if (!previous) return { calorieAdjustment: 0, planSince: todayKey };
  const sameBody =
    previous.activityLevel === input.activityLevel &&
    previous.gender === input.gender &&
    previous.heightCm === input.heightCm;
  // The correction belongs to the activity it was measured with.
  const calorieAdjustment = sameBody ? input.calorieAdjustment : 0;
  const samePlan =
    sameBody &&
    previous.goal === input.goal &&
    previous.goalPace === input.goalPace &&
    previous.calorieAdjustment === calorieAdjustment;
  return {
    calorieAdjustment,
    planSince: (samePlan && previous.planSince) || todayKey,
  };
}

function daysBetween(fromKey: string, toKey: string): number {
  return Math.round(
    (parseDateKey(toKey).getTime() - parseDateKey(fromKey).getTime()) /
      86_400_000
  );
}

interface WeeklyWeight {
  week: number;
  /** Average day of the weigh-ins, counted from the first full week. */
  day: number;
  weightKg: number;
}

function toWeeklyWeights(
  logs: readonly WeightLog[],
  startKey: string,
  weekCount: number
): WeeklyWeight[] {
  // The last entry of a day replaces the earlier ones.
  const byDate = new Map<string, WeightLog>();
  for (const log of logs) {
    const known = byDate.get(log.dateKey);
    if (!known || log.id > known.id) byDate.set(log.dateKey, log);
  }
  const weeks = new Map<number, { days: number; kg: number; count: number }>();
  for (const log of byDate.values()) {
    const day = daysBetween(startKey, log.dateKey);
    const week = Math.floor(day / 7);
    if (week < Math.max(0, weekCount - MAX_WEEKS) || week >= weekCount) continue;
    const sum = weeks.get(week) ?? { days: 0, kg: 0, count: 0 };
    weeks.set(week, {
      days: sum.days + day,
      kg: sum.kg + log.weightKg,
      count: sum.count + 1,
    });
  }
  return [...weeks]
    .filter(([, sum]) => sum.count >= MIN_WEIGH_INS_PER_WEEK)
    .map(([week, sum]) => ({
      week,
      day: sum.days / sum.count,
      weightKg: sum.kg / sum.count,
    }))
    .sort((a, b) => a.week - b.week);
}

/** Straight line through the weekly weights, with how far off its slope may be. */
function fitDailyChange(weeks: readonly WeeklyWeight[]) {
  const mean = (pick: (item: WeeklyWeight) => number) =>
    weeks.reduce((sum, item) => sum + pick(item), 0) / weeks.length;
  const meanDay = mean((item) => item.day);
  const meanKg = mean((item) => item.weightKg);
  let spreadDays = 0;
  let shared = 0;
  for (const { day, weightKg } of weeks) {
    spreadDays += (day - meanDay) ** 2;
    shared += (day - meanDay) * (weightKg - meanKg);
  }
  const slope = shared / spreadDays;
  const leftover = weeks.reduce(
    (sum, { day, weightKg }) =>
      sum + (weightKg - meanKg - slope * (day - meanDay)) ** 2,
    0
  );
  // A mistyped weight makes the line fit badly, which lowers the certainty.
  const spreadKg = Math.max(
    WEEKLY_SPREAD_KG,
    Math.sqrt(leftover / (weeks.length - 2))
  );
  return { slope, error: spreadKg / Math.sqrt(spreadDays) };
}

function suggestAdjustment(
  profile: UserProfile,
  energyGapKcal: number
): number | null {
  const step = Math.max(
    -MAX_ADJUSTMENT_STEP,
    Math.min(MAX_ADJUSTMENT_STEP, energyGapKcal)
  );
  const next = Math.max(
    -MAX_ADJUSTMENT,
    Math.min(
      MAX_ADJUSTMENT,
      Math.round((profile.calorieAdjustment + step) / ADJUSTMENT_ROUNDING) *
        ADJUSTMENT_ROUNDING
    )
  );
  const { dailyCalories } = calculateNutritionTargets({
    ...profile,
    calorieAdjustment: next,
  });
  const change = dailyCalories - profile.dailyCalories;
  // The minimum calories can leave no room to go lower.
  return Math.abs(change) >= ADJUSTMENT_ROUNDING && change * energyGapKcal > 0
    ? next
    : null;
}

/**
 * Compares the logged weights with the forecast of the current plan. Null while
 * they agree, or while there are too few weights to be sure that they do not.
 */
export function reviewTarget({
  profile,
  weightLogs,
  dailyIntake,
  goalHistory,
  todayKey,
}: {
  profile: UserProfile;
  weightLogs: readonly WeightLog[];
  dailyIntake: readonly DailyTrendPoint[];
  goalHistory: readonly GoalRecord[];
  todayKey: string;
}): TargetReview | null {
  if (!profile.planSince) return null;
  const startKey = shiftDateKey(profile.planSince, SETTLING_DAYS);
  const weekCount = Math.floor(daysBetween(startKey, todayKey) / 7);
  const weeks = toWeeklyWeights(weightLogs, startKey, weekCount);
  const lastWeek = weeks.at(-1)?.week ?? -1;
  if (weeks.length < MIN_WEEKS || lastWeek < weekCount - 2) return null;

  const planned = (profile.dailyCalories - profile.tdee) / KCAL_PER_KG;
  const { slope, error } = fitDailyChange(weeks);
  const gap = slope - planned;
  if (Math.abs(gap) < CERTAINTY * error) return null;
  if (Math.abs(gap) * KCAL_PER_KG < MIN_GAP_KCAL) return null;
  if (profile.goal === "lose" && gap < 0) {
    const fastLossKg = Math.min(
      FAST_LOSS_KG,
      profile.weightKg * FAST_LOSS_SHARE
    );
    if (-slope * 7 <= fastLossKg) return null;
  }

  const firstKey = shiftDateKey(startKey, weeks[0].week * 7);
  const totalDays = (lastWeek - weeks[0].week + 1) * 7;
  const endKey = shiftDateKey(firstKey, totalDays - 1);
  let loggedDays = 0;
  let intake = 0;
  let target = 0;
  for (const { dateKey, totalCalories } of dailyIntake) {
    if (dateKey < firstKey || dateKey > endKey) continue;
    const dayTarget =
      findGoalOn(goalHistory, dateKey)?.dailyCalories ?? profile.dailyCalories;
    if (totalCalories < dayTarget * FULL_DAY_SHARE) continue;
    loggedDays += 1;
    intake += totalCalories;
    target += dayTarget;
  }
  const averageIntake = loggedDays > 0 ? intake / loggedDays : 0;
  const averageTarget = loggedDays > 0 ? target / loggedDays : 0;

  const gapKcal = gap * KCAL_PER_KG;
  const eatingShare = (averageIntake - averageTarget) / gapKcal;
  const cause: ReviewCause =
    loggedDays < totalDays * MIN_LOGGED_SHARE
      ? "logs"
      : eatingShare >= 0.5
        ? "intake"
        : "burn";

  return {
    plannedWeeklyKg: planned * 7,
    actualWeeklyKg: slope * 7,
    loggedDays,
    totalDays,
    averageIntake: Math.round(averageIntake),
    averageTarget: Math.round(averageTarget),
    cause,
    suggestedAdjustment:
      cause === "burn"
        ? suggestAdjustment(
            profile,
            averageIntake - slope * KCAL_PER_KG - profile.tdee
          )
        : null,
  };
}

/** Days until the target weight at the measured speed, or null when it moves away. */
export function estimateDaysAtTrend(
  weightKg: number,
  targetWeightKg: number,
  weeklyKg: number
): number | null {
  const days = ((targetWeightKg - weightKg) / weeklyKg) * 7;
  return days > 0 && days <= 3650 ? Math.ceil(days) : null;
}

/** False for a while after the user chose to leave the target as it is. */
export function isReviewNoticeDue(
  dismissedOn: string | null,
  todayKey: string
): boolean {
  return !dismissedOn || todayKey >= shiftDateKey(dismissedOn, DISMISS_DAYS);
}

/** For example "turun 0,3 kg per minggu". */
export function describeWeeklyChange(weeklyKg: number): string {
  const amount = formatWeight(Math.abs(weeklyKg));
  if (amount === "0,0") return "tetap";
  return `${weeklyKg < 0 ? "turun" : "naik"} ${amount} kg per minggu`;
}

export function describeReview(
  goal: GoalType,
  { plannedWeeklyKg, actualWeeklyKg }: TargetReview
): string {
  const moved = describeWeeklyChange(actualWeeklyKg).split(" ")[0];
  if (goal === "maintain") return `Berat ${moved}, padahal ingin dijaga`;
  const wanted = goal === "lose" ? "turun" : "naik";
  if (moved === "tetap") return `Berat belum ${wanted}`;
  if (moved !== wanted) return `Berat ${moved}, padahal ingin ${wanted}`;
  const faster = Math.abs(actualWeeklyKg) > Math.abs(plannedWeeklyKg);
  return `Berat ${wanted} lebih ${faster ? "cepat" : "lambat"} dari perkiraan`;
}

export function describeCause(review: TargetReview): string {
  if (review.cause === "logs") {
    return "Catatan makan belum cukup lengkap, jadi penyebabnya bisa dari makanan atau aktivitas.";
  }
  if (review.cause === "intake") {
    const side =
      review.averageIntake > review.averageTarget ? "di atas" : "di bawah";
    return `Rata-rata makan ${side} target, jadi targetnya sendiri belum perlu diubah.`;
  }
  return "Makan sudah sekitar target. Aktivitas atau takaran makanan mungkin berbeda dari perkiraan.";
}
