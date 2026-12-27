import type { DailyTrendPoint } from "../types/nutrition";
import { classifyCalendarDay, shiftMonth } from "./calendar";
import {
  formatShortWeekday,
  getRecentDateKeys,
  parseDateKey,
  shiftDateKey,
} from "./date";

export type TrendPeriod = "7d" | "3m" | "1y";

interface DayTarget {
  dailyCalories: number;
  targetProteinG: number;
}

/** Targets of a day, or null when they are not known. */
type TargetLookup = (dateKey: string) => DayTarget | null;

export interface ChartBucketPoint {
  key: string;
  label: string;
  avgCalories: number;
  avgProteinG: number;
  loggedDays: number;
  totalDays: number;
  /** Average target of the logged days, null when one of them is not known. */
  targetCalories: number | null;
}

export interface MultiRangeTrendSummary {
  startDateKey: string;
  buckets: ChartBucketPoint[];
  avgCalories: number;
  avgProteinG: number;
  /** Averages of the targets on the counted days, null when one is not known. */
  target: DayTarget | null;
  /** Counted days with a known target. */
  judgedDaysCount: number;
  onTargetDaysCount: number;
}

/** Without any day, the target of `fallbackKey` counts. */
function averageTarget(
  dateKeys: readonly string[],
  targetOn: TargetLookup,
  fallbackKey: string
): DayTarget | null {
  const targets = (dateKeys.length > 0 ? dateKeys : [fallbackKey]).map(targetOn);
  const known = targets.filter((target) => target !== null);
  if (known.length < targets.length) return null;
  const average = (key: keyof DayTarget) =>
    Math.round(known.reduce((sum, item) => sum + item[key], 0) / known.length);
  return {
    dailyCalories: average("dailyCalories"),
    targetProteinG: average("targetProteinG"),
  };
}

const MONTH_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

function formatDayMonth(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return `${date.getDate()}/${date.getMonth() + 1}`;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function getMonthDaysCount(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

/** Computes the earliest YYYY-MM-DD key required for the selected trend period. */
export function getTrendRangeStartKey(
  period: TrendPeriod,
  todayKey: string
): string {
  if (period === "7d") {
    return shiftDateKey(todayKey, -6);
  }
  if (period === "3m") {
    return shiftDateKey(todayKey, -83);
  }
  const today = parseDateKey(todayKey);
  const startMonth = shiftMonth(today.getFullYear(), today.getMonth(), -11);
  return `${startMonth.year}-${pad2(startMonth.monthIndex0 + 1)}-01`;
}

/**
 * Aggregates sparse daily SQLite summaries into readable chart buckets
 * for 7 Days (daily), 3 Months (12 weekly averages), or 1 Year (12 monthly averages).
 */
export function buildMultiRangeTrendSummary(
  dailyPoints: readonly DailyTrendPoint[],
  targetOn: TargetLookup,
  period: TrendPeriod,
  todayKey: string
): MultiRangeTrendSummary {
  const startDateKey = getTrendRangeStartKey(period, todayKey);
  const pointMap = new Map<string, DailyTrendPoint>();
  for (const point of dailyPoints) {
    pointMap.set(point.dateKey, point);
  }

  const caloriesTargetOn = (dateKey: string) =>
    targetOn(dateKey)?.dailyCalories ?? null;

  let buckets: ChartBucketPoint[] = [];

  if (period === "7d") {
    const keys = getRecentDateKeys(todayKey, 7);
    buckets = keys.map((key) => {
      const point = pointMap.get(key);
      const cal = Math.round(point?.totalCalories ?? 0);
      const protein = Math.round((point?.totalProteinG ?? 0) * 10) / 10;
      return {
        key,
        label: formatShortWeekday(key),
        avgCalories: cal,
        avgProteinG: protein,
        loggedDays: cal > 0 ? 1 : 0,
        totalDays: 1,
        targetCalories: caloriesTargetOn(key),
      };
    });
  } else if (period === "3m") {
    // 12 weekly buckets covering the last 84 days
    for (let weekIdx = 0; weekIdx < 12; weekIdx++) {
      const offsetFromStart = weekIdx * 7;
      let sumCal = 0;
      let sumProtein = 0;
      const loggedKeys: string[] = [];
      const firstKey = shiftDateKey(startDateKey, offsetFromStart);
      for (let d = 0; d < 7; d++) {
        const key = shiftDateKey(startDateKey, offsetFromStart + d);
        const p = pointMap.get(key);
        if (p && p.totalCalories > 0) {
          sumCal += p.totalCalories;
          sumProtein += p.totalProteinG;
          loggedKeys.push(key);
        }
      }
      const logged = loggedKeys.length;
      buckets.push({
        key: firstKey,
        label: formatDayMonth(firstKey),
        avgCalories: logged > 0 ? Math.round(sumCal / logged) : 0,
        avgProteinG:
          logged > 0 ? Math.round((sumProtein / logged) * 10) / 10 : 0,
        loggedDays: logged,
        totalDays: 7,
        targetCalories:
          averageTarget(loggedKeys, targetOn, shiftDateKey(firstKey, 6))
            ?.dailyCalories ?? null,
      });
    }
  } else {
    const today = parseDateKey(todayKey);
    const baseStart = shiftMonth(today.getFullYear(), today.getMonth(), -11);

    for (let i = 0; i < 12; i++) {
      const m = shiftMonth(baseStart.year, baseStart.monthIndex0, i);
      const prefix = `${m.year}-${pad2(m.monthIndex0 + 1)}`;
      let sumCal = 0;
      let sumProtein = 0;
      const loggedKeys: string[] = [];
      for (const p of dailyPoints) {
        if (p.dateKey.startsWith(`${prefix}-`) && p.totalCalories > 0) {
          sumCal += p.totalCalories;
          sumProtein += p.totalProteinG;
          loggedKeys.push(p.dateKey);
        }
      }
      const logged = loggedKeys.length;
      const daysInMonth = getMonthDaysCount(m.year, m.monthIndex0);
      buckets.push({
        key: prefix,
        label: MONTH_SHORT_ID[m.monthIndex0],
        avgCalories: logged > 0 ? Math.round(sumCal / logged) : 0,
        avgProteinG:
          logged > 0 ? Math.round((sumProtein / logged) * 10) / 10 : 0,
        loggedDays: logged,
        totalDays: daysInMonth,
        targetCalories:
          averageTarget(loggedKeys, targetOn, `${prefix}-${daysInMonth}`)
            ?.dailyCalories ?? null,
      });
    }
  }

  // Today counts only once it reaches the target, because the day is not over.
  const periodLoggedPoints = dailyPoints.filter(
    (p) =>
      p.dateKey >= startDateKey &&
      p.dateKey <= todayKey &&
      p.totalCalories > 0 &&
      (p.dateKey !== todayKey ||
        classifyCalendarDay(p.totalCalories, caloriesTargetOn(p.dateKey)) !==
          "logged")
  );

  const loggedDaysCount = periodLoggedPoints.length;
  const totalCalSum = periodLoggedPoints.reduce(
    (sum, p) => sum + p.totalCalories,
    0
  );
  const totalProteinSum = periodLoggedPoints.reduce(
    (sum, p) => sum + p.totalProteinG,
    0
  );

  const judgedPoints = periodLoggedPoints.filter(
    (p) => targetOn(p.dateKey) !== null
  );
  const onTargetDaysCount = judgedPoints.filter(
    (p) =>
      classifyCalendarDay(p.totalCalories, caloriesTargetOn(p.dateKey)) ===
      "on_target"
  ).length;

  return {
    startDateKey,
    buckets,
    avgCalories:
      loggedDaysCount > 0 ? Math.round(totalCalSum / loggedDaysCount) : 0,
    avgProteinG:
      loggedDaysCount > 0
        ? Math.round((totalProteinSum / loggedDaysCount) * 10) / 10
        : 0,
    target: averageTarget(
      periodLoggedPoints.map((p) => p.dateKey),
      targetOn,
      todayKey
    ),
    judgedDaysCount: judgedPoints.length,
    onTargetDaysCount,
  };
}
