import assert from "node:assert/strict";
import test from "node:test";

import type { ProfileInput, UserProfile } from "../types/nutrition";
import { classifyCalendarDay } from "./calendar";
import { alignProfileGoal } from "./goal";
import {
  estimatePastGoal,
  findGoalOn,
  getFirstRecordedKey,
  getMissingGoalRecords,
  type GoalRecord,
  PAST_GOAL_KEY,
} from "./goal-history";
import { calculateNutritionTargets } from "./nutrition";

function makeProfile(
  values: Partial<ProfileInput>,
  updatedAt: Date
): UserProfile {
  const input: ProfileInput = {
    name: "Uji",
    gender: "male",
    age: 25,
    heightCm: 170,
    weightKg: 72,
    targetWeightKg: 78,
    activityLevel: "moderate",
    goal: "gain",
    goalPace: "medium",
    calorieAdjustment: 0,
    ...values,
  };
  return {
    id: 1,
    ...input,
    ...calculateNutritionTargets(input),
    updatedAt: updatedAt.toISOString(),
    planSince: null,
  };
}

/** Same steps as the repository: add what is missing, sorted by date. */
function record(
  records: GoalRecord[],
  profile: UserProfile,
  todayKey: string
): GoalRecord[] {
  const byDate = new Map(
    [
      ...records,
      ...getMissingGoalRecords(
        records,
        profile,
        alignProfileGoal(profile),
        todayKey
      ),
    ].map((item) => [item.dateKey, item])
  );
  return [...byDate.values()].sort((a, b) => (a.dateKey < b.dateKey ? -1 : 1));
}

const GAINING = makeProfile({}, new Date(2026, 11, 2, 9));
const LOSING = makeProfile(
  { goal: "lose", targetWeightKg: 67 },
  new Date(2026, 11, 20, 9)
);

test("a day keeps the goal it had after the goal changes", () => {
  const before = record([], GAINING, "2026-12-10");
  const records = record(before, LOSING, "2026-12-20");
  assert.equal(findGoalOn(records, "2026-12-07")?.goal, "gain");
  assert.equal(findGoalOn(records, "2026-12-19")?.goal, "gain");
  assert.equal(findGoalOn(records, "2026-12-20")?.goal, "lose");

  const eaten = GAINING.dailyCalories;
  const statusOn = (dateKey: string) =>
    classifyCalendarDay(eaten, findGoalOn(records, dateKey)!.dailyCalories);
  assert.equal(statusOn("2026-12-07"), "on_target");
  assert.equal(statusOn("2026-12-21"), "over");
});

test("days before the first save of an older version stay unknown", () => {
  const records = record([], LOSING, "2026-12-28");
  assert.equal(getFirstRecordedKey(records), "2026-12-20");
  assert.equal(findGoalOn(records, "2026-12-07"), null);
  assert.equal(classifyCalendarDay(2495, null), "unknown");
});

test("nothing is added while the targets stay the same", () => {
  const records = record([], GAINING, "2026-12-10");
  assert.deepEqual(
    getMissingGoalRecords(records, GAINING, GAINING, "2026-12-15"),
    []
  );
});

test("the last goal chosen on a day counts", () => {
  let records = record([], GAINING, "2026-12-10");
  records = record(records, LOSING, "2026-12-20");
  records = record(records, GAINING, "2026-12-20");
  assert.equal(findGoalOn(records, "2026-12-20")?.goal, "gain");
  assert.equal(records.length, 2);
});

test("a corrected old profile counts from the day of the correction", () => {
  const conflicting = makeProfile(
    { goal: "gain", targetWeightKg: 67 },
    new Date(2026, 11, 2, 9)
  );
  const records = record([], conflicting, "2026-12-28");
  assert.equal(findGoalOn(records, "2026-12-27")?.goal, "gain");
  assert.equal(findGoalOn(records, "2026-12-28")?.goal, "lose");
});

test("a goal filled in later covers only days without a record", () => {
  const records = record([], LOSING, "2026-12-28");
  const past = estimatePastGoal(
    "gain",
    LOSING,
    [
      { id: 1, dateKey: "2026-12-02", weightKg: 70, createdAt: "" },
      { id: 2, dateKey: "2026-12-20", weightKg: 72, createdAt: "" },
    ],
    "2026-12-20"
  );
  const { tdee } = makeProfile({ weightKg: 70 }, new Date());
  assert.equal(past.dailyCalories, tdee + 300);
  const all = [past, ...records];
  assert.equal(findGoalOn(all, "2026-12-07")?.dateKey, PAST_GOAL_KEY);
  assert.equal(findGoalOn(all, "2026-12-20")?.goal, "lose");
  assert.equal(getFirstRecordedKey(all), "2026-12-20");
});
