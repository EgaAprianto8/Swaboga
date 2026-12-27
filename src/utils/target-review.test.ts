import assert from "node:assert/strict";
import test from "node:test";

import type { UserProfile, WeightLog } from "../types/nutrition";
import { shiftDateKey } from "./date";
import { calculateNutritionTargets } from "./nutrition";
import {
  continuePlan,
  describeReview,
  estimateDaysAtTrend,
  isReviewNoticeDue,
  reviewTarget,
} from "./target-review";

const START = "2027-01-01";

function profileWith(patch: Partial<UserProfile> = {}): UserProfile {
  const input = {
    id: 1,
    updatedAt: "2027-01-01T00:00:00.000Z",
    planSince: START,
    name: "Tes",
    gender: "male" as const,
    age: 22,
    heightCm: 175,
    weightKg: 72,
    targetWeightKg: 67,
    activityLevel: "moderate" as const,
    goal: "lose" as const,
    goalPace: "medium" as const,
    calorieAdjustment: 0,
    ...patch,
  };
  return { ...input, ...calculateNutritionTargets(input) };
}

/** Weigh-ins every other day, with swings that cancel out within a few days. */
function weighIns(days: number, weeklyKg: number, every = 2): WeightLog[] {
  const swings = [0.4, -0.3, 0.1, -0.4, 0.3, -0.1];
  const logs: WeightLog[] = [];
  for (let day = 0; day < days; day += every) {
    logs.push({
      id: logs.length + 1,
      dateKey: shiftDateKey(START, day),
      weightKg:
        Math.round(
          (72 + (weeklyKg * day) / 7 + swings[logs.length % 6]) * 10
        ) / 10,
      createdAt: "",
    });
  }
  return logs;
}

function review({
  days = 50,
  weeklyKg = 0,
  weightLogs = weighIns(days, weeklyKg),
  calories,
  loggedEvery = 1,
  profile = profileWith(),
}: {
  days?: number;
  weeklyKg?: number;
  weightLogs?: WeightLog[];
  calories?: number;
  loggedEvery?: number;
  profile?: UserProfile;
}) {
  const dailyIntake = [];
  for (let day = 0; day < days; day += loggedEvery) {
    dailyIntake.push({
      dateKey: shiftDateKey(START, day),
      totalCalories: calories ?? profile.dailyCalories,
      totalProteinG: 0,
      totalCarbsG: 0,
      totalFatG: 0,
      waterMl: 0,
    });
  }
  return reviewTarget({
    profile,
    weightLogs,
    dailyIntake,
    goalHistory: [{ ...profile, dateKey: START }],
    todayKey: shiftDateKey(START, days),
  });
}

test("a weight on course gives no review", () => {
  assert.equal(review({ weeklyKg: -0.36 }), null);
  assert.equal(review({ weeklyKg: -0.3 }), null);
});

test("a weight that stands still although the target is followed asks about activity", () => {
  const profile = profileWith();
  const result = review({ profile });
  assert.ok(result);
  assert.equal(result.cause, "burn");
  assert.equal(describeReview("lose", result), "Berat belum turun");
  // Capped per review, although the weights point to nearly 400.
  assert.equal(result.suggestedAdjustment, -200);
  const next = calculateNutritionTargets({
    ...profile,
    calorieAdjustment: -200,
  });
  assert.equal(next.dailyCalories, profile.dailyCalories - 200);
});

test("nothing is concluded in the first weeks", () => {
  assert.equal(review({ days: 21 }), null);
  assert.equal(review({ days: 27 }), null);
});

test("too few or outdated weights give no review", () => {
  assert.equal(review({ weightLogs: weighIns(50, 0, 7) }), null);
  assert.equal(review({ days: 70, weightLogs: weighIns(42, 0) }), null);
});

test("one mistyped weight does not cause a review", () => {
  const weightLogs = weighIns(50, -0.36);
  weightLogs[22] = { ...weightLogs[22], weightKg: 172 };
  assert.equal(review({ weightLogs }), null);
});

test("patchy food logs give no advice to change the target", () => {
  const result = review({ loggedEvery: 3 });
  assert.equal(result?.cause, "logs");
  assert.equal(result?.suggestedAdjustment, null);
});

test("half-logged days do not count as logged", () => {
  assert.equal(review({ calories: 700 })?.cause, "logs");
});

test("eating above target explains the weight without a lower target", () => {
  const profile = profileWith();
  const result = review({ profile, calories: profile.tdee });
  assert.equal(result?.cause, "intake");
  assert.equal(result?.suggestedAdjustment, null);
});

test("losing faster than planned only matters when it is very fast", () => {
  assert.equal(review({ weeklyKg: -0.68 }), null);
  const result = review({ weeklyKg: -1.1 });
  assert.ok(result);
  assert.equal(result.suggestedAdjustment, 200);
  assert.match(describeReview("lose", result), /lebih cepat/);
});

test("a gain that stays away suggests more calories", () => {
  const profile = profileWith({ goal: "gain", targetWeightKg: 80, goalPace: "fast" });
  const result = review({ profile });
  assert.ok(result?.suggestedAdjustment);
  assert.ok(result.suggestedAdjustment > 0);
});

test("the minimum calories leave no lower target to suggest", () => {
  const profile = profileWith({
    gender: "female",
    age: 40,
    heightCm: 150,
    weightKg: 72,
    activityLevel: "sedentary",
  });
  const floor = { ...profile, dailyCalories: 1200, tdee: 1600 };
  const result = review({ profile: floor });
  assert.equal(result?.cause, "burn");
  assert.equal(result?.suggestedAdjustment, null);
});

test("the need never drops below what the body uses at rest", () => {
  const input = profileWith({
    activityLevel: "sedentary",
    calorieAdjustment: -500,
  });
  assert.equal(input.tdee, input.bmr);
});

test("a plan restarts when it changes, not when a weight is logged", () => {
  const saved = profileWith({ calorieAdjustment: -150 });
  const today = "2027-02-10";
  assert.deepEqual(continuePlan(saved, { ...saved, weightKg: 71 }, today), {
    calorieAdjustment: -150,
    planSince: START,
  });
  assert.deepEqual(
    continuePlan(saved, { ...saved, goalPace: "slow" }, today),
    { calorieAdjustment: -150, planSince: today }
  );
  assert.deepEqual(
    continuePlan(saved, { ...saved, activityLevel: "light" }, today),
    { calorieAdjustment: 0, planSince: today }
  );
  assert.equal(
    continuePlan({ ...saved, planSince: null }, saved, today).planSince,
    today
  );
  assert.equal(continuePlan(null, saved, today).planSince, today);
});

test("the date follows the measured speed", () => {
  assert.equal(estimateDaysAtTrend(72, 67, -0.5), 70);
  assert.equal(estimateDaysAtTrend(72, 67, 0.1), null);
  assert.equal(estimateDaysAtTrend(72, 67, 0), null);
});

test("a dismissed review stays away for three weeks", () => {
  assert.equal(isReviewNoticeDue(null, "2027-02-01"), true);
  assert.equal(isReviewNoticeDue("2027-02-01", "2027-02-21"), false);
  assert.equal(isReviewNoticeDue("2027-02-01", "2027-02-22"), true);
});

