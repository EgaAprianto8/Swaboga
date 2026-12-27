import assert from "node:assert/strict";
import test from "node:test";

import {
  buildMultiRangeTrendSummary,
  getTrendRangeStartKey,
} from "./trends";

const always = (dailyCalories: number) => () => ({
  dailyCalories,
  targetProteinG: 100,
});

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

  const weekly = buildMultiRangeTrendSummary(sample, always(2100), "7d", "2026-12-01");
  assert.equal(weekly.buckets.length, 7);
  assert.equal(weekly.avgCalories, 2100);
  assert.equal(weekly.judgedDaysCount, 2);

  const threeMonths = buildMultiRangeTrendSummary(sample, always(2100), "3m", "2026-12-01");
  assert.equal(threeMonths.buckets.length, 12);
  assert.equal(threeMonths.buckets[0].label, "9/9");
  assert.equal(threeMonths.buckets[11].label, "25/11");

  const oneYear = buildMultiRangeTrendSummary(sample, always(2100), "1y", "2026-12-01");
  assert.equal(oneYear.buckets.length, 12);
  assert.equal(oneYear.buckets[0].label, "Jan");
  assert.equal(oneYear.buckets[11].label, "Des");
  assert.equal(oneYear.buckets[11].avgCalories, 2200);
  assert.equal(oneYear.buckets[10].avgCalories, 2000);
});

test("today counts towards the averages only once it reaches the target", () => {
  const day = (dateKey: string, totalCalories: number) => ({
    dateKey,
    totalCalories,
    totalProteinG: 90,
    totalCarbsG: 200,
    totalFatG: 50,
    waterMl: 1500,
  });
  const yesterday = day("2026-11-30", 2000);

  const morning = buildMultiRangeTrendSummary(
    [yesterday, day("2026-12-01", 400)],
    always(2000),
    "7d",
    "2026-12-01"
  );
  assert.equal(morning.judgedDaysCount, 1);
  assert.equal(morning.avgCalories, 2000);
  assert.equal(morning.buckets[6].avgCalories, 400);

  const evening = buildMultiRangeTrendSummary(
    [yesterday, day("2026-12-01", 1800)],
    always(2000),
    "7d",
    "2026-12-01"
  );
  assert.equal(evening.judgedDaysCount, 2);
  assert.equal(evening.onTargetDaysCount, 2);
});

test("each day is measured against its own target", () => {
  const day = (dateKey: string, totalCalories: number) => ({
    dateKey,
    totalCalories,
    totalProteinG: 90,
    totalCarbsG: 200,
    totalFatG: 50,
    waterMl: 1500,
  });
  // Unknown until the 27th, gaining on the 28th and 29th, losing from the 30th.
  const targetOn = (dateKey: string) => {
    if (dateKey < "2026-11-28") return null;
    return always(dateKey < "2026-11-30" ? 2900 : 2200)();
  };
  const points = [
    day("2026-11-27", 2500),
    day("2026-11-28", 2700),
    day("2026-11-30", 2700),
  ];
  const summary = buildMultiRangeTrendSummary(points, targetOn, "7d", "2026-12-01");
  assert.equal(summary.judgedDaysCount, 2);
  assert.equal(summary.onTargetDaysCount, 1);
  assert.equal(summary.target, null);
  assert.deepEqual(
    summary.buckets.map((bucket) => bucket.targetCalories),
    [null, null, null, 2900, 2900, 2200, 2200]
  );

  const known = buildMultiRangeTrendSummary(
    points.slice(1),
    targetOn,
    "3m",
    "2026-12-01"
  );
  assert.equal(known.target?.dailyCalories, 2550);
  assert.equal(known.buckets[11].targetCalories, 2550);
});
