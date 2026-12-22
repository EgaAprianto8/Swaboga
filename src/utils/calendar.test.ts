import assert from "node:assert/strict";
import test from "node:test";

import {
  classifyCalendarDay,
  computeWeeklyConsistencyStreak,
  formatMonthYear,
  getMonthGrid,
  getWeekStartKey,
  getYearMonthPrefix,
  shiftMonth,
} from "./calendar";

test("shiftMonth wraps cleanly across year boundaries", () => {
  assert.deepEqual(shiftMonth(2026, 11, 1), { year: 2027, monthIndex0: 0 });
  assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, monthIndex0: 11 });
  assert.equal(formatMonthYear(2026, 11), "Desember 2026");
  assert.equal(getYearMonthPrefix(2026, 0), "2026-01");
});

test("getMonthGrid builds Monday-first 7-column grids", () => {
  // Dec 1, 2026 is a Tuesday -> index 1 on Mon-first grid -> 1 leading empty cell
  const dec2026 = getMonthGrid(2026, 11);
  assert.equal(dec2026.length % 7, 0);
  assert.equal(dec2026[0]?.dateKey, null);
  assert.deepEqual(dec2026[1], { dateKey: "2026-12-01", dayNumber: 1 });
  assert.deepEqual(dec2026[31], { dateKey: "2026-12-31", dayNumber: 31 });

  const numbered = dec2026.filter((cell) => cell.dateKey !== null);
  assert.equal(numbered.length, 31);

  // Feb 2024 (leap year) has 29 days
  const feb2024 = getMonthGrid(2024, 1).filter((c) => c.dayNumber !== null);
  assert.equal(feb2024.length, 29);
});

test("computeWeeklyConsistencyStreak matches Hevy active-week logic", () => {
  assert.equal(computeWeeklyConsistencyStreak([], "2026-12-01"), 0);

  // 2026-12-01 is Tuesday; its Monday is 2026-11-30
  assert.equal(getWeekStartKey("2026-12-01"), "2026-11-30");

  // Logs across 3 consecutive Mon-Sun weeks including current week
  const threeWeeks = ["2026-12-01", "2026-11-26", "2026-11-18"];
  assert.equal(computeWeeklyConsistencyStreak(threeWeeks, "2026-12-01"), 3);

  // Current week unlogged yet, but previous 2 consecutive weeks active -> still 2
  const pendingCurrentWeek = ["2026-11-28", "2026-11-20"];
  assert.equal(
    computeWeeklyConsistencyStreak(pendingCurrentWeek, "2026-12-01"),
    2
  );

  // Gap week (missing 2026-11-16..22) stops streak at 2
  const withGap = ["2026-12-01", "2026-11-25", "2026-11-10"];
  assert.equal(computeWeeklyConsistencyStreak(withGap, "2026-12-01"), 2);

  // Two consecutive missed weeks -> streak resets to 0
  const stale = ["2026-11-10"];
  assert.equal(computeWeeklyConsistencyStreak(stale, "2026-12-01"), 0);
});

test("classifyCalendarDay labels intake states relative to target calories", () => {
  assert.equal(classifyCalendarDay(0, 2000), "empty");
  assert.equal(classifyCalendarDay(900, 2000), "logged");
  assert.equal(classifyCalendarDay(1690, 2000), "logged");
  assert.equal(classifyCalendarDay(1700, 2000), "on_target");
  assert.equal(classifyCalendarDay(1800, 2000), "on_target");
  assert.equal(classifyCalendarDay(2200, 2000), "on_target");
  assert.equal(classifyCalendarDay(2210, 2000), "over");
});
