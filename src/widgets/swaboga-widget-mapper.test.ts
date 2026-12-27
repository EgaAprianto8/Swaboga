import assert from "node:assert/strict";
import test from "node:test";

import { createDefaultReminderSettings } from "../utils/reminders";
import {
  buildSwabogaWidgetSnapshot,
  inferWidgetCalorieState,
  inferWidgetDayPhase,
} from "./swaboga-widget-mapper";

test("buildSwabogaWidgetSnapshot computes day phase, calorie state, and dual bars", () => {
  const snapshot = buildSwabogaWidgetSnapshot({
    profile: {
      id: 1,
      name: "Ega",
      gender: "male",
      age: 25,
      heightCm: 170,
      weightKg: 65,
      targetWeightKg: 63,
      activityLevel: "light",
      goal: "maintain",
      goalPace: "medium",
      calorieAdjustment: 0,
      bmr: 1593,
      tdee: 2190,
      dailyCalories: 2000,
      targetProteinG: 100,
      targetCarbsG: 250,
      targetFatG: 67,
      dailyWaterMl: 2000,
      updatedAt: "2026-12-01T00:00:00.000Z",
      planSince: null,
    },
    todayPoint: {
      dateKey: "2026-12-01",
      totalCalories: 1500,
      totalProteinG: 84.4,
      totalCarbsG: 180.2,
      totalFatG: 42.1,
      waterMl: 1000,
    },
    weeklyStreak: 2,
    reminderSettings: createDefaultReminderSettings(),
    now: new Date("2026-12-01T12:00:00"),
  });

  assert.equal(snapshot.dateKey, "2026-12-01");
  assert.equal(snapshot.profileName, "Ega");
  assert.equal(snapshot.caloriesConsumed, 1500);
  assert.equal(snapshot.remainingCalories, 500);
  assert.equal(snapshot.excessCalories, 0);
  assert.equal(snapshot.caloriesProgress, 0.75);
  assert.equal(snapshot.calorieState, "under");
  assert.equal(snapshot.dayPhase, "siang");
  assert.equal(snapshot.waterMl, 1000);
  assert.equal(snapshot.waterProgress, 0.5);
  assert.equal(snapshot.nextReminderLabel, "Makan Siang · 12:30");
});

test("inferWidgetDayPhase and inferWidgetCalorieState handle pagi/malam and empty/over", () => {
  assert.equal(inferWidgetDayPhase(new Date(2026, 11, 1, 7, 0)), "pagi");
  assert.equal(inferWidgetDayPhase(new Date(2026, 11, 1, 14, 0)), "siang");
  assert.equal(inferWidgetDayPhase(new Date(2026, 11, 1, 21, 0)), "malam");
  assert.equal(inferWidgetDayPhase(new Date(2026, 11, 1, 2, 0)), "malam");

  assert.equal(inferWidgetCalorieState(0, 2000), "empty");
  assert.equal(inferWidgetCalorieState(1200, 2000), "under");
  assert.equal(inferWidgetCalorieState(1850, 2000), "on_target");
  assert.equal(inferWidgetCalorieState(2350, 2000), "over");
});
