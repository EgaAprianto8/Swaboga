import assert from "node:assert/strict";
import test from "node:test";

import type { DailyTrendPoint } from "../types/nutrition";
import { computeWeeklyInsight } from "./weekly-insight";

function day(
  dateKey: string,
  totalCalories: number,
  totalProteinG = 80
): DailyTrendPoint {
  return {
    dateKey,
    totalCalories,
    totalProteinG,
    totalCarbsG: 200,
    totalFatG: 60,
    waterMl: 1500,
  };
}

test("computeWeeklyInsight handles empty trend window", () => {
  assert.deepEqual(
    computeWeeklyInsight([day("2026-12-01", 0, 0)], 2000),
    {
      loggedDaysCount: 0,
      onTargetDaysCount: 0,
      avgCalories: 0,
      avgProteinG: 0,
      bestDay: null,
    }
  );
});

test("computeWeeklyInsight calculates adherence and picks closest on-target day", () => {
  const trends = [
    day("2026-11-26", 0, 0),
    day("2026-11-27", 1950, 100),
    day("2026-11-28", 2500, 110),
    day("2026-11-29", 1100, 50),
    day("2026-11-30", 2040, 100),
  ];

  const insight = computeWeeklyInsight(trends, 2000);
  assert.equal(insight.loggedDaysCount, 4);
  assert.equal(insight.onTargetDaysCount, 2);
  assert.equal(insight.avgCalories, Math.round((1950 + 2500 + 1100 + 2040) / 4));
  assert.equal(insight.bestDay?.dateKey, "2026-11-30");
});
