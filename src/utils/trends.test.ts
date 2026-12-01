import assert from "node:assert/strict";
import test from "node:test";

import {
  buildMultiRangeTrendSummary,
  getTrendRangeStartKey,
} from "./trends";

test("getTrendRangeStartKey computes 7d, 3m (84 days), and 1y month start accurately", () => {
  assert.equal(getTrendRangeStartKey("7d", "2026-12-01"), "2026-11-25");
  assert.equal(getTrendRangeStartKey("3m", "2026-12-01"), "2026-09-09");
  assert.equal(getTrendRangeStartKey("1y", "2026-12-01"), "2026-01-01");
});

test("buildMultiRangeTrendSummary aggregates 3m into 12 weeks and 1y into 12 months", () => {
  const sample = [
    {
      dateKey: "2026-11-28",
      totalCalories: 2000,
      totalProteinG: 100,
      totalCarbsG: 250,
      totalFatG: 60,
      waterMl: 1500,
    },
    {
      dateKey: "2026-12-01",
      totalCalories: 2200,
      totalProteinG: 120,
      totalCarbsG: 260,
      totalFatG: 70,
      waterMl: 2000,
    },
  ];

  const weekly = buildMultiRangeTrendSummary(sample, 2100, "7d", "2026-12-01");
  assert.equal(weekly.buckets.length, 7);
  assert.equal(weekly.avgCalories, 2100);
  assert.equal(weekly.loggedDaysCount, 2);

  const threeMonths = buildMultiRangeTrendSummary(sample, 2100, "3m", "2026-12-01");
  assert.equal(threeMonths.buckets.length, 12);
  assert.equal(threeMonths.buckets[0].label, "M1");
  assert.equal(threeMonths.buckets[11].label, "M12");

  const oneYear = buildMultiRangeTrendSummary(sample, 2100, "1y", "2026-12-01");
  assert.equal(oneYear.buckets.length, 12);
  assert.equal(oneYear.buckets[0].label, "Jan");
  assert.equal(oneYear.buckets[11].label, "Des");
  assert.equal(oneYear.buckets[11].avgCalories, 2200);
  assert.equal(oneYear.buckets[10].avgCalories, 2000);
});
