import { parseDateKey, shiftDateKey, toLocalDateKey } from "./date";

const MONTH_FULL_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export const WEEKDAYS_MON_FIRST = [
  "Sen",
  "Sel",
  "Rab",
  "Kam",
  "Jum",
  "Sab",
  "Min",
] as const;

export type CalendarDayStatus = "empty" | "logged" | "on_target" | "over" | "unknown";

export interface CalendarCell {
  dateKey: string | null;
  dayNumber: number | null;
}

export function formatMonthYear(year: number, monthIndex0: number): string {
  return `${MONTH_FULL_ID[monthIndex0] ?? ""} ${year}`.trim();
}

export function getYearMonthPrefix(year: number, monthIndex0: number): string {
  return `${year}-${String(monthIndex0 + 1).padStart(2, "0")}`;
}

export function shiftMonth(
  year: number,
  monthIndex0: number,
  deltaMonths: number
): { year: number; monthIndex0: number } {
  const d = new Date(year, monthIndex0 + deltaMonths, 1);
  return { year: d.getFullYear(), monthIndex0: d.getMonth() };
}

/** Builds a Monday-first calendar grid for the given year & 0-based month. */
export function getMonthGrid(year: number, monthIndex0: number): CalendarCell[] {
  const firstDay = new Date(year, monthIndex0, 1);
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  // Convert JS Sun=0..Sat=6 into Mon=0..Sun=6.
  const leadingEmpty = (firstDay.getDay() + 6) % 7;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < leadingEmpty; i += 1) {
    cells.push({ dateKey: null, dayNumber: null });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = toLocalDateKey(new Date(year, monthIndex0, day));
    cells.push({ dateKey, dayNumber: day });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ dateKey: null, dayNumber: null });
  }
  return cells;
}

/** Returns Monday's YYYY-MM-DD key for the week containing dateKey. */
export function getWeekStartKey(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const offsetFromMonday = (d.getDay() + 6) % 7;
  return shiftDateKey(dateKey, -offsetFromMonday);
}

/**
 * Hevy-style active weekly streak: counts consecutive Monday-Sunday weeks
 * with at least one logged day, without penalizing today if current week
 * hasn't been logged yet while last week was active.
 */
export function computeWeeklyConsistencyStreak(
  loggedDates: readonly string[],
  referenceDateKey: string
): number {
  if (loggedDates.length === 0) {
    return 0;
  }

  const activeWeeks = new Set(loggedDates.map(getWeekStartKey));
  const currentWeekStart = getWeekStartKey(referenceDateKey);
  const prevWeekStart = shiftDateKey(currentWeekStart, -7);

  let cursor = activeWeeks.has(currentWeekStart)
    ? currentWeekStart
    : activeWeeks.has(prevWeekStart)
      ? prevWeekStart
      : null;

  if (!cursor) {
    return 0;
  }

  let streak = 0;
  while (activeWeeks.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -7);
  }
  return streak;
}

/** Share of the calorie target that counts as "sesuai target" on every screen. */
export const ON_TARGET_MIN_RATIO = 0.85;
export const ON_TARGET_MAX_RATIO = 1.1;

export function classifyCalendarDay(
  totalCalories: number,
  /** Null when the target of that day is not known. */
  targetCalories: number | null
): CalendarDayStatus {
  if (totalCalories <= 0) {
    return "empty";
  }
  if (targetCalories === null) {
    return "unknown";
  }
  const safeTarget = targetCalories > 0 ? targetCalories : 2000;
  if (totalCalories > safeTarget * ON_TARGET_MAX_RATIO) {
    return "over";
  }
  if (totalCalories >= safeTarget * ON_TARGET_MIN_RATIO) {
    return "on_target";
  }
  return "logged";
}
