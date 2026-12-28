import type { GoalType, UserProfile } from "../types/nutrition";
import { toLocalDateKey } from "./date";

/** The goal and daily targets from a date until the next record. */
export interface GoalRecord {
  dateKey: string;
  goal: GoalType;
  dailyCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
}

/**
 * 1.5.0 also had records without a real date, such as "0000-00-00" for a goal the
 * user filled in for all older days. They can come back from a backup.
 */
export function hasRealDate(record: GoalRecord): boolean {
  return /^[12]\d{3}-\d{2}-\d{2}$/.test(record.dateKey);
}

export function toGoalRecord(
  dateKey: string,
  profile: Omit<GoalRecord, "dateKey">
): GoalRecord {
  return {
    dateKey,
    goal: profile.goal,
    dailyCalories: profile.dailyCalories,
    targetProteinG: profile.targetProteinG,
    targetCarbsG: profile.targetCarbsG,
    targetFatG: profile.targetFatG,
  };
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
  // A date ahead of today comes from a wrong phone clock, so it does not count yet.
  let latest = findGoalOn(records, todayKey);
  if (!latest) {
    const savedKey = toLocalDateKey(new Date(savedProfile.updatedAt));
    latest = toGoalRecord(
      savedKey < todayKey ? savedKey : todayKey,
      savedProfile
    );
    missing.push(latest);
  }
  const current = toGoalRecord(todayKey, currentProfile);
  const changed =
    current.goal !== latest.goal ||
    current.dailyCalories !== latest.dailyCalories ||
    current.targetProteinG !== latest.targetProteinG;
  if (changed) missing.push(current);
  return missing;
}
