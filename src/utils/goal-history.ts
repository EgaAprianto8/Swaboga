import type { GoalType, UserProfile, WeightLog } from "../types/nutrition";
import { toLocalDateKey } from "./date";
import { calculateTargetsWithOffset } from "./nutrition";

/** The goal and daily targets from a date until the next record. */
export interface GoalRecord {
  dateKey: string;
  goal: GoalType;
  dailyCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
}

/** Sorts before every date. Holds the goal the user gave for days without a record. */
export const PAST_GOAL_KEY = "0000-00-00";

function toRecord(dateKey: string, profile: Omit<GoalRecord, "dateKey">): GoalRecord {
  return {
    dateKey,
    goal: profile.goal,
    dailyCalories: profile.dailyCalories,
    targetProteinG: profile.targetProteinG,
    targetCarbsG: profile.targetCarbsG,
    targetFatG: profile.targetFatG,
  };
}

/** First day with a goal that the app recorded itself. */
export function getFirstRecordedKey(
  records: readonly GoalRecord[]
): string | null {
  return (
    records.find((record) => record.dateKey !== PAST_GOAL_KEY)?.dateKey ?? null
  );
}

/** The record that applied on a date, or null when nobody knows. Expects sorted records. */
export function findGoalOn(
  records: readonly GoalRecord[],
  dateKey: string
): GoalRecord | null {
  return records.findLast((record) => record.dateKey <= dateKey) ?? null;
}

/**
 * Records that are still missing for a saved profile. Older versions kept only the
 * latest profile, so what is known for sure starts on the day it was last saved.
 */
export function getMissingGoalRecords(
  records: readonly GoalRecord[],
  /** As stored, with the targets that were shown until now. */
  savedProfile: UserProfile,
  /** As the app uses it today. */
  currentProfile: UserProfile,
  todayKey: string
): GoalRecord[] {
  const missing: GoalRecord[] = [];
  let latest = records.at(-1);
  if (!latest || latest.dateKey === PAST_GOAL_KEY) {
    latest = toRecord(
      toLocalDateKey(new Date(savedProfile.updatedAt)),
      savedProfile
    );
    missing.push(latest);
  }
  const current = toRecord(
    latest.dateKey > todayKey ? latest.dateKey : todayKey,
    currentProfile
  );
  const changed =
    current.goal !== latest.goal ||
    current.dailyCalories !== latest.dailyCalories ||
    current.targetProteinG !== latest.targetProteinG;
  if (changed) missing.push(current);
  return missing;
}

/**
 * Daily calories that versions before 1.5.0 added for each goal. Goals filled in
 * later are for days from those versions.
 */
const OLD_CALORIE_OFFSETS: Record<GoalType, number> = {
  lose: -400,
  maintain: 0,
  gain: 300,
};

/** Targets for a goal the user remembers, with the last weight from that time. */
export function estimatePastGoal(
  goal: GoalType,
  profile: UserProfile,
  weightLogs: readonly WeightLog[],
  firstRecordedKey: string
): GoalRecord {
  const lastWeight = weightLogs
    .filter((log) => log.dateKey < firstRecordedKey)
    .reduce<WeightLog | null>(
      (last, log) => (!last || log.dateKey >= last.dateKey ? log : last),
      null
    );
  const past = {
    ...profile,
    goal,
    calorieAdjustment: 0,
    weightKg: lastWeight?.weightKg ?? profile.weightKg,
  };
  return toRecord(PAST_GOAL_KEY, {
    ...past,
    ...calculateTargetsWithOffset(past, OLD_CALORIE_OFFSETS[goal]),
  });
}
