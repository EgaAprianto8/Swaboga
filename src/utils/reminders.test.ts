import assert from "node:assert/strict";
import test from "node:test";

import type { FoodLog } from "../types/nutrition";
import {
  createDefaultReminderSettings,
  evaluateTodayReminders,
  formatReminderTime,
  parseManualHourMinute,
  parseTimeText,
  parseReminderSettings,
  shiftReminderTime,
} from "./reminders";

function makeLog(mealType: FoodLog["mealType"]): FoodLog {
  return {
    id: 1,
    dateKey: "2026-12-01",
    mealType,
    foodName: "Nasi putih",
    portionLabel: "1 centong",
    calories: 180,
    proteinG: 3,
    carbsG: 40,
    fatG: 0.4,
    source: "tkpi",
    createdAt: "2026-12-01T07:45:00.000Z",
  };
}

test("parseReminderSettings merges persisted slots safely and formats times", () => {
  const parsed = parseReminderSettings(
    JSON.stringify({
      enabled: true,
      schedules: [{ id: "breakfast", hour: 8, minute: 15, enabled: true }],
    })
  );

  assert.equal(parsed.enabled, true);
  assert.equal(parsed.schedules.length, 4);
  assert.equal(
    formatReminderTime(parsed.schedules[0].hour, parsed.schedules[0].minute),
    "08:15"
  );
  assert.equal(parsed.schedules[1].id, "lunch");
});

test("shiftReminderTime wraps cleanly past midnight", () => {
  assert.deepEqual(shiftReminderTime(0, 10, -15), { hour: 23, minute: 55 });
  assert.deepEqual(shiftReminderTime(23, 50, 15), { hour: 0, minute: 5 });
});

test("parseManualHourMinute clamps invalid manual hour/minute entries safely", () => {
  assert.deepEqual(parseManualHourMinute("7", "5", 12, 0), {
    hour: 7,
    minute: 5,
  });
  assert.deepEqual(parseManualHourMinute("29", "75", 12, 0), {
    hour: 23,
    minute: 59,
  });
  assert.deepEqual(parseManualHourMinute("", "15", 8, 30), {
    hour: 8,
    minute: 15,
  });
});

test("evaluateTodayReminders flags unlogged due slots and marks logged slots done", () => {
  const settings = createDefaultReminderSettings();
  const statusList = evaluateTodayReminders(
    settings,
    [makeLog("breakfast")],
    500,
    new Date("2026-12-01T13:00:00")
  );

  const breakfast = statusList.find((item) => item.schedule.id === "breakfast");
  const lunch = statusList.find((item) => item.schedule.id === "lunch");
  const dinner = statusList.find((item) => item.schedule.id === "dinner");

  assert.equal(breakfast?.isCompletedToday, true);
  assert.equal(breakfast?.isDueNow, false);
  assert.equal(lunch?.isCompletedToday, false);
  assert.equal(lunch?.isDueNow, true);
  assert.equal(dinner?.isDueNow, false);
});

test("parseTimeText reads common ways of typing a time and clamps the rest", () => {
  assert.deepEqual(parseTimeText("07:30", 12, 0), { hour: 7, minute: 30 });
  assert.deepEqual(parseTimeText("7.5", 12, 0), { hour: 7, minute: 5 });
  assert.deepEqual(parseTimeText("0730", 12, 0), { hour: 7, minute: 30 });
  assert.deepEqual(parseTimeText("730", 12, 0), { hour: 7, minute: 30 });
  assert.deepEqual(parseTimeText("19", 12, 15), { hour: 19, minute: 0 });
  assert.deepEqual(parseTimeText("", 12, 15), { hour: 12, minute: 15 });
  assert.deepEqual(parseTimeText("2575", 12, 15), { hour: 23, minute: 59 });
});
