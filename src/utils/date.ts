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

const DAY_SHORT_ID = [
  "Min",
  "Sen",
  "Sel",
  "Rab",
  "Kam",
  "Jum",
  "Sab",
] as const;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** Format a local Date object into YYYY-MM-DD without UTC day shift. */
export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

export function getTodayDateKey(): string {
  return toLocalDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + deltaDays);
  return toLocalDateKey(date);
}

export function getRecentDateKeys(endDateKey: string, count: number): string[] {
  const keys: string[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    keys.push(shiftDateKey(endDateKey, -offset));
  }
  return keys;
}

export function formatDisplayDate(
  dateKey: string,
  today: string = getTodayDateKey()
): string {
  if (dateKey === today) {
    return "Hari ini";
  }
  if (dateKey === shiftDateKey(today, -1)) {
    return "Kemarin";
  }
  if (dateKey === shiftDateKey(today, 1)) {
    return "Besok";
  }
  const date = parseDateKey(dateKey);
  const dayName = DAY_SHORT_ID[date.getDay()];
  const monthName = MONTH_SHORT_ID[date.getMonth()];
  return `${dayName}, ${date.getDate()} ${monthName}`;
}

/** For example "27 Des 2026, 21.05". */
export function formatDateTime(date: Date): string {
  const day = `${date.getDate()} ${MONTH_SHORT_ID[date.getMonth()]} ${date.getFullYear()}`;
  return `${day}, ${pad2(date.getHours())}.${pad2(date.getMinutes())}`;
}

export function formatShortWeekday(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return DAY_SHORT_ID[date.getDay()];
}
