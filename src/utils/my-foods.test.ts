import assert from "node:assert/strict";
import test from "node:test";

import type { FoodLog } from "../types/nutrition";
import {
  computeMyFoods,
  inferDefaultMealType,
  parseMealParamOrDefault,
  stepMealType,
} from "./my-foods";

function makeLog(
  id: number,
  foodName: string,
  portionLabel: string,
  calories: number,
  createdAt: string
): FoodLog {
  return {
    id,
    dateKey: createdAt.slice(0, 10),
    mealType: "lunch",
    foodName,
    portionLabel,
    calories,
    proteinG: 10,
    carbsG: 20,
    fatG: 5,
    source: "manual",
    createdAt,
  };
}

test("computeMyFoods ranks recent and frequent items without duplicates", () => {
  const logs: FoodLog[] = [
    makeLog(1, "Nasi Putih", "1 centong", 195, "2026-11-28T08:00:00.000Z"),
    makeLog(2, "Telur Rebus", "1 butir", 78, "2026-11-29T08:00:00.000Z"),
    makeLog(3, "nasi putih", "1 Centong", 200, "2026-11-30T08:00:00.000Z"),
    makeLog(4, "Tempe Goreng", "2 potong", 160, "2026-11-30T12:00:00.000Z"),
    makeLog(5, "Nasi Putih", "1 centong", 195, "2026-12-01T07:00:00.000Z"),
    makeLog(6, "Kopi Susu", "1 gelas", 120, "2026-12-01T09:00:00.000Z"),
  ];

  const result = computeMyFoods(logs, 3);
  assert.equal(result.recent.length, 3);
  assert.equal(result.recent[0]?.foodName, "Kopi Susu");
  assert.equal(result.recent[1]?.foodName, "Nasi Putih");
  assert.equal(result.recent[2]?.foodName, "Tempe Goreng");

  assert.equal(result.frequent.length, 3);
  assert.equal(result.frequent[0]?.foodName, "Nasi Putih");
  assert.equal(result.frequent[0]?.useCount, 3);
});

test("computeMyFoods handles empty history gracefully", () => {
  assert.deepEqual(computeMyFoods([], 5), { recent: [], frequent: [] });
});

test("inferDefaultMealType maps local hours to Indonesian meal slots", () => {
  assert.equal(inferDefaultMealType(new Date(2026, 11, 1, 7, 30)), "breakfast");
  assert.equal(inferDefaultMealType(new Date(2026, 11, 1, 12, 15)), "lunch");
  assert.equal(inferDefaultMealType(new Date(2026, 11, 1, 16, 0)), "snack");
  assert.equal(inferDefaultMealType(new Date(2026, 11, 1, 20, 0)), "dinner");
});

test("parseMealParamOrDefault uses dynamic local time unless explicit param is provided", () => {
  assert.equal(
    parseMealParamOrDefault("dinner", new Date(2026, 11, 1, 7, 30)),
    "dinner"
  );
  assert.equal(
    parseMealParamOrDefault(undefined, new Date(2026, 11, 1, 7, 30)),
    "breakfast"
  );
  assert.equal(
    parseMealParamOrDefault(undefined, new Date(2026, 11, 1, 19, 30)),
    "dinner"
  );
});

test("stepMealType cycles cleanly forward and backward across all 4 slots", () => {
  assert.equal(stepMealType("breakfast", 1), "lunch");
  assert.equal(stepMealType("lunch", 1), "dinner");
  assert.equal(stepMealType("dinner", 1), "snack");
  assert.equal(stepMealType("snack", 1), "breakfast");
  assert.equal(stepMealType("breakfast", -1), "snack");
  assert.equal(stepMealType("snack", -1), "dinner");
});
