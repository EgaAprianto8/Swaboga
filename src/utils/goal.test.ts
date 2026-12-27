import assert from "node:assert/strict";
import test from "node:test";

import type { UserProfile } from "../types/nutrition";
import { alignProfileGoal, resolveGoal, resolveGoalForm } from "./goal";
import { calculateNutritionTargets } from "./nutrition";

function profileWith(patch: Partial<UserProfile>): UserProfile {
  const input = {
    id: 1,
    updatedAt: "2026-12-27T00:00:00.000Z",
    name: "Tes",
    gender: "male" as const,
    age: 22,
    heightCm: 175,
    weightKg: 72,
    targetWeightKg: 67,
    activityLevel: "active" as const,
    goal: "maintain" as const,
    ...patch,
  };
  return { ...input, ...calculateNutritionTargets(input) };
}

test("a saved profile that maintains 72 kg with a 67 kg target gets a deficit", () => {
  const saved = profileWith({});
  assert.equal(saved.dailyCalories, 2948);
  const aligned = alignProfileGoal(saved);
  assert.equal(aligned.goal, "lose");
  assert.equal(aligned.dailyCalories, 2548);
  assert.equal(aligned.updatedAt, saved.updatedAt);
});

test("a consistent profile is returned untouched", () => {
  const saved = profileWith({ goal: "lose" });
  assert.equal(alignProfileGoal(saved), saved);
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
