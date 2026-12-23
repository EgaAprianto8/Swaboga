import type {
  FoodLog,
  MealReminderSchedule,
  ReminderSettings,
  ReminderSlotId,
} from "../types/nutrition";

export const REMINDER_SETTINGS_STORAGE_KEY = "meal_reminders_v1";

export const DEFAULT_REMINDER_SCHEDULES: readonly MealReminderSchedule[] = [
  {
    id: "breakfast",
    label: "Sarapan",
    description: "Jangan lupa catat asupan makan pagi Anda.",
    hour: 7,
    minute: 30,
    enabled: true,
    mealType: "breakfast",
  },
  {
    id: "lunch",
    label: "Makan siang",
    description: "Cek kalori makan siang agar target harian terjaga.",
    hour: 12,
    minute: 30,
    enabled: true,
    mealType: "lunch",
  },
  {
    id: "dinner",
    label: "Makan malam",
    description: "Lengkapi jurnal makan malam sebelum tidur.",
    hour: 19,
    minute: 0,
    enabled: true,
    mealType: "dinner",
  },
  {
    id: "water",
    label: "Minum sore",
    description: "Minum segelas air putih dan catat target hidrasi.",
    hour: 15,
    minute: 0,
    enabled: false,
  },
];

export function createDefaultReminderSettings(): ReminderSettings {
  return {
    enabled: false,
    schedules: DEFAULT_REMINDER_SCHEDULES.map((item) => ({ ...item })),
  };
}

function clampHour(hour: unknown, fallback: number): number {
  if (typeof hour !== "number" || !Number.isFinite(hour)) return fallback;
  return Math.max(0, Math.min(23, Math.floor(hour)));
}

function clampMinute(minute: unknown, fallback: number): number {
  if (typeof minute !== "number" || !Number.isFinite(minute)) return fallback;
  return Math.max(0, Math.min(59, Math.floor(minute)));
}

/**
 * Parses persisted reminder JSON safely, preserving default metadata and slots
 * even across partial or legacy payloads.
 */
export function parseReminderSettings(raw: string | null): ReminderSettings {
  const defaults = createDefaultReminderSettings();
  if (!raw) return defaults;

  try {
    const parsed = JSON.parse(raw) as Partial<ReminderSettings> | null;
    if (!parsed || typeof parsed !== "object") return defaults;

    const byId = new Map<ReminderSlotId, Partial<MealReminderSchedule>>();
    if (Array.isArray(parsed.schedules)) {
      for (const item of parsed.schedules) {
        if (item && typeof item.id === "string") {
          byId.set(item.id as ReminderSlotId, item);
        }
      }
    }

    return {
      enabled: Boolean(parsed.enabled),
      schedules: defaults.schedules.map((slot) => {
        const saved = byId.get(slot.id);
        if (!saved) return slot;
        return {
          ...slot,
          hour: clampHour(saved.hour, slot.hour),
          minute: clampMinute(saved.minute, slot.minute),
          enabled:
            typeof saved.enabled === "boolean" ? saved.enabled : slot.enabled,
        };
      }),
    };
  } catch {
    return defaults;
  }
}

export function formatReminderTime(hour: number, minute: number): string {
  const h = String(clampHour(hour, 0)).padStart(2, "0");
  const m = String(clampMinute(minute, 0)).padStart(2, "0");
  return `${h}:${m}`;
}

export function shiftReminderTime(
  hour: number,
  minute: number,
  deltaMinutes: number
): { hour: number; minute: number } {
  const totalMinutes =
    (((clampHour(hour, 0) * 60 + clampMinute(minute, 0) + deltaMinutes) % 1440) +
      1440) %
    1440;
  return {
    hour: Math.floor(totalMinutes / 60),
    minute: totalMinutes % 60,
  };
}

/**
 * Parses direct numeric hour/minute input from manual HH:MM text boxes,
 * clamping values cleanly to 00-23 and 00-59.
 */
export function parseManualHourMinute(
  hourRaw: string,
  minuteRaw: string,
  fallbackHour: number,
  fallbackMinute: number
): { hour: number; minute: number } {
  const hDigits = hourRaw.replace(/\D/g, "");
  const mDigits = minuteRaw.replace(/\D/g, "");
  const parsedH = hDigits.length > 0 ? Number(hDigits) : fallbackHour;
  const parsedM = mDigits.length > 0 ? Number(mDigits) : fallbackMinute;
  return {
    hour: clampHour(parsedH, fallbackHour),
    minute: clampMinute(parsedM, fallbackMinute),
  };
}

/** Reads a typed time such as "07:30", "7.30", or "0730". */
export function parseTimeText(
  text: string,
  fallbackHour: number,
  fallbackMinute: number
): { hour: number; minute: number } {
  const digits = text.replace(/\D/g, "");
  const split = /^\s*(\d{1,2})\D+(\d{1,2})\s*$/.exec(text);
  const [hour, minute] = split
    ? [split[1], split[2]]
    : digits.length > 2
      ? [digits.slice(0, -2), digits.slice(-2)]
      : [digits, digits ? "0" : ""];
  return parseManualHourMinute(hour, minute, fallbackHour, fallbackMinute);
}

export interface PendingReminderItem {
  schedule: MealReminderSchedule;
  isDueNow: boolean;
  isCompletedToday: boolean;
}

/**
 * Evaluates today's reminder slots against logged food slots and hydration so
 * users see which meals are still missing right from the header bell center.
 */
export function evaluateTodayReminders(
  settings: ReminderSettings,
  todayLogs: readonly FoodLog[],
  todayWaterMl: number,
  now: Date = new Date()
): PendingReminderItem[] {
  const loggedMealTypes = new Set(todayLogs.map((item) => item.mealType));
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  return settings.schedules.map((schedule) => {
    const slotMinutes = schedule.hour * 60 + schedule.minute;
    const isCompletedToday = schedule.mealType
      ? loggedMealTypes.has(schedule.mealType)
      : todayWaterMl >= 1000;
    const isDueNow =
      schedule.enabled && nowMinutes >= slotMinutes && !isCompletedToday;

    return {
      schedule,
      isDueNow,
      isCompletedToday,
    };
  });
}

/** The home-screen widget keeps its earlier wording. */
const WIDGET_LABELS: Record<ReminderSlotId, string> = {
  breakfast: "Sarapan",
  lunch: "Makan Siang",
  dinner: "Makan Malam",
  water: "Hidrasi Sore",
};

export function inferNextReminderLabel(
  settings: ReminderSettings,
  now: Date = new Date()
): string {
  const active = settings.schedules.filter((s) => s.enabled);
  const pool =
    active.length > 0 ? active : DEFAULT_REMINDER_SCHEDULES.slice(0, 3);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const sorted = [...pool].sort(
    (a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)
  );
  const next =
    sorted.find((item) => item.hour * 60 + item.minute > nowMinutes) ?? sorted[0];

  return `${WIDGET_LABELS[next.id]} · ${formatReminderTime(next.hour, next.minute)}`;
}

export function describeActiveReminders(settings: ReminderSettings): string {
  const count = settings.schedules.filter((slot) => slot.enabled).length;
  return settings.enabled && count > 0 ? `${count} jadwal aktif` : "Mati";
}
