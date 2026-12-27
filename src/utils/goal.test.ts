import assert from "node:assert/strict";
import test from "node:test";

import type { UserProfile } from "../types/nutrition";
import {
  alignProfileGoal,
  estimateDaysToTarget,
  resolveGoal,
  resolveGoalForm,
} from "./goal";
import { calculateNutritionTargets } from "./nutrition";

function profileWith(patch: Partial<UserProfile>): UserProfile {
  const input = {
    id: 1,
    updatedAt: "2026-12-27T00:00:00.000Z",
    planSince: null,
    name: "Tes",
    gender: "male" as const,
    age: 22,
    heightCm: 175,
    weightKg: 72,
    targetWeightKg: 67,
    activityLevel: "active" as const,
    goal: "maintain" as const,
    goalPace: "medium" as const,
    calorieAdjustment: 0,
    ...patch,
  };
  return { ...input, ...calculateNutritionTargets(input) };
}

test("a saved profile that maintains 72 kg with a 67 kg target gets a deficit", () => {
  const saved = profileWith({});
  assert.equal(saved.dailyCalories, 2948);
  const aligned = alignProfileGoal(saved);
  assert.equal(aligned.goal, "lose");
  assert.equal(aligned.dailyCalories, 2552);
  assert.equal(aligned.updatedAt, saved.updatedAt);
});

test("a profile saved with the old fixed deficit gets the new one", () => {
  const saved = { ...profileWith({ goal: "lose" }), dailyCalories: 2548 };
  assert.equal(alignProfileGoal(saved).dailyCalories, 2552);
});

test("the estimated date follows the pace", () => {
  const days = (patch: Partial<UserProfile>) =>
    estimateDaysToTarget(profileWith({ goal: "lose", ...patch }));
  // Losing 0.5% a week from 72 to 67 kg: ln(72 / 67) / 0.005 = 14.4 weeks.
  assert.equal(days({}), 101);
  assert.equal(days({ goalPace: "slow" }), 202);
  assert.equal(days({ goalPace: "fast" }), 68);
  assert.equal(days({ goal: "gain", targetWeightKg: 77 }), 126);
  assert.equal(days({ goal: "maintain" }), null);
  assert.equal(days({ goal: "gain" }), null);
});

test("minimum calories delay the date or put the target out of reach", () => {
  const small = {
    gender: "female" as const,
    age: 45,
    heightCm: 150,
    weightKg: 52,
    targetWeightKg: 47,
    activityLevel: "sedentary" as const,
    goal: "lose" as const,
    goalPace: "fast" as const,
    calorieAdjustment: 0,
  };
  const profile = profileWith(small);
  assert.equal(profile.dailyCalories, 1200);
  const days = estimateDaysToTarget(profile);
  // The chosen pace alone would take about 95 days.
  assert.ok(days !== null && days > 300, String(days));
  assert.equal(estimateDaysToTarget({ ...profile, age: 75 }), null);
});

test("losing lasts until the target, then daily ups and downs keep maintaining", () => {
  assert.equal(resolveGoal("lose", 67.1, 67), "lose");
  assert.equal(resolveGoal("lose", 67, 67), "maintain");
  assert.equal(resolveGoal("lose", 66.5, 67), "maintain");
  assert.equal(resolveGoal("maintain", 68.5, 67), "maintain");
  assert.equal(resolveGoal("maintain", 65.5, 67), "maintain");
  assert.equal(resolveGoal("maintain", 69.5, 67), "lose");
});

test("gaining mirrors losing", () => {
  assert.equal(resolveGoal("gain", 59.9, 60), "gain");
  assert.equal(resolveGoal("gain", 60, 60), "maintain");
  assert.equal(resolveGoal("maintain", 55, 60), "gain");
  assert.equal(resolveGoal("lose", 55, 60), "gain");
});

test("typing a target weight picks the goal, even for a small difference", () => {
  const by = (weight: number, target: number) =>
    resolveGoalForm({ by: "target", goal: "maintain" }, weight, target);
  assert.deepEqual(by(72, 67), { goal: "lose", suggestedTargetKg: null });
  assert.deepEqual(by(72, 71.5), { goal: "lose", suggestedTargetKg: null });
  assert.deepEqual(by(72, 72), { goal: "maintain", suggestedTargetKg: null });
  assert.deepEqual(by(72, 75), { goal: "gain", suggestedTargetKg: null });
});

test("picking a goal keeps a target that fits and replaces one that does not", () => {
  const pick = (goal: "lose" | "maintain" | "gain", target: number | null) =>
    resolveGoalForm({ by: "goal", goal }, 72, target);
  assert.equal(pick("lose", 67).suggestedTargetKg, null);
  assert.equal(pick("maintain", 67).suggestedTargetKg, 72);
  assert.equal(pick("gain", 67).suggestedTargetKg, 75);
  assert.equal(pick("lose", null).suggestedTargetKg, 69);
});

test("a half-typed number leaves the goal alone", () => {
  const choice = { by: "target", goal: "lose" } as const;
  assert.equal(resolveGoalForm(choice, 72, 6).goal, "lose");
  assert.equal(resolveGoalForm(choice, Number.NaN, 67).goal, "lose");
});
