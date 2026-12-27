import assert from "node:assert/strict";
import test from "node:test";

import { getRecentDateKeys, shiftDateKey } from "./date";
import {
  calculateNutritionTargets,
  computeBmiSummary,
  summarizeDailyIntake,
} from "./nutrition";

test("calculateNutritionTargets computes realistic male maintain targets", () => {
  const result = calculateNutritionTargets({
    name: "Ega",
    gender: "male",
    age: 25,
    heightCm: 170,
    weightKg: 65,
    targetWeightKg: 65,
    activityLevel: "moderate",
    goal: "maintain",
    goalPace: "medium",
    calorieAdjustment: 0,
  });

  // Mifflin-St Jeor: 10*65 + 6.25*170 - 5*25 + 5 = 650 + 1062.5 - 125 + 5 = 1592.5 -> 1593
  assert.equal(result.bmr, 1593);
  assert.equal(result.tdee, Math.round(1592.5 * 1.55));
  assert.equal(result.dailyCalories, result.tdee);
  assert.ok(result.targetProteinG >= 85 && result.targetProteinG <= 130);
  assert.ok(result.targetCarbsG > 100);
  assert.ok(result.targetFatG > 40);
  assert.equal(result.dailyWaterMl, 2250);
});

test("calculateNutritionTargets enforces safe floor on aggressive deficit", () => {
  const result = calculateNutritionTargets({
    name: "Test",
    gender: "female",
    age: 40,
    heightCm: 150,
    weightKg: 45,
    targetWeightKg: 42,
    activityLevel: "sedentary",
    goal: "lose",
    goalPace: "medium",
    calorieAdjustment: 0,
  });

  assert.ok(result.dailyCalories >= 1200);
  assert.ok(result.dailyWaterMl >= 1500);
});

test("summarizeDailyIntake computes totals and remaining calories", () => {
  const summary = summarizeDailyIntake(
    {
      id: 1,
      name: "Ega",
      gender: "male",
      age: 25,
      heightCm: 170,
      weightKg: 65,
      targetWeightKg: 65,
      activityLevel: "light",
      goal: "maintain",
      goalPace: "medium",
      calorieAdjustment: 0,
      bmr: 1593,
      tdee: 2190,
      dailyCalories: 2190,
      targetProteinG: 91,
      targetCarbsG: 277,
      targetFatG: 66,
      dailyWaterMl: 2250,
      updatedAt: "2026-12-01T00:00:00.000Z",
      planSince: null,
    },
    [
      {
        id: 1,
        dateKey: "2026-12-01",
        mealType: "breakfast",
        foodName: "Telur Rebus",
        portionLabel: "2 butir",
        calories: 156,
        proteinG: 13,
        carbsG: 1.2,
        fatG: 10.6,
        source: "preset",
        createdAt: "2026-12-01T07:00:00.000Z",
      },
      {
        id: 2,
        dateKey: "2026-12-01",
        mealType: "lunch",
        foodName: "Nasi Ayam",
        portionLabel: "1 porsi",
        calories: 550,
        proteinG: 32,
        carbsG: 68,
        fatG: 14,
        source: "manual",
        createdAt: "2026-12-01T12:00:00.000Z",
      },
    ],
    750
  );

  assert.equal(summary.totalCalories, 706);
  assert.equal(summary.remainingCalories, 2190 - 706);
  assert.equal(summary.totalProteinG, 45);
  assert.equal(summary.waterMl, 750);
});

test("date helpers shift and build 7-day windows accurately", () => {
  assert.equal(shiftDateKey("2026-12-01", -1), "2026-11-30");
  assert.equal(shiftDateKey("2026-12-01", 1), "2026-12-02");
  const keys = getRecentDateKeys("2026-12-01", 7);
  assert.equal(keys.length, 7);
  assert.equal(keys[0], "2026-11-25");
  assert.equal(keys[6], "2026-12-01");
});

test("computeBmiSummary categorizes BMI cleanly", () => {
  assert.deepEqual(computeBmiSummary(65, 170), { bmi: 22.5, label: "Normal" });
  assert.deepEqual(computeBmiSummary(50, 170), { bmi: 17.3, label: "Kurus" });
  assert.deepEqual(computeBmiSummary(100, 200), { bmi: 25, label: "Normal" });
  assert.deepEqual(computeBmiSummary(75, 170), { bmi: 26, label: "Berlebih" });
  assert.deepEqual(computeBmiSummary(108, 200), { bmi: 27, label: "Berlebih" });
  assert.deepEqual(computeBmiSummary(80, 170), { bmi: 27.7, label: "Obesitas" });
});

test("the deficit and surplus follow body weight and pace", () => {
  const offset = (
    weightKg: number,
    goal: "lose" | "gain",
    goalPace: "slow" | "medium" | "fast"
  ) => {
    const { dailyCalories, tdee } = calculateNutritionTargets({
      name: "Tes",
      gender: "male",
      age: 25,
      heightCm: 175,
      weightKg,
      targetWeightKg: weightKg,
      activityLevel: "active",
      goal,
      goalPace,
      calorieAdjustment: 0,
    });
    return dailyCalories - tdee;
  };
  assert.equal(offset(72, "lose", "slow"), -198);
  assert.equal(offset(72, "lose", "medium"), -396);
  assert.equal(offset(72, "lose", "fast"), -594);
  assert.equal(offset(50, "lose", "medium"), -275);
  assert.equal(offset(72, "gain", "slow"), 198);
  assert.equal(offset(72, "gain", "medium"), 297);
  assert.equal(offset(72, "gain", "fast"), 396);
  // Never more than 1 kg a week.
  assert.equal(offset(200, "lose", "fast"), -1100);
});
