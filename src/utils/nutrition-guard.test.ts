import assert from "node:assert/strict";
import test from "node:test";

import tkpiFoods from "../data/tkpi-foods.json";
import {
  findNutritionIssue,
  guardAnalyzedItem,
  isPortionPlausible,
  repairNutrition,
} from "./nutrition-guard";

const food = (kcal: number, proteinG: number, carbsG: number, fatG: number) => ({
  kcal,
  proteinG,
  carbsG,
  fatG,
});

test("findNutritionIssue rejects figures that cannot be right", () => {
  assert.equal(findNutritionIssue("Nasi putih", food(130, 2.7, 28, 0.3)), null);
  assert.equal(findNutritionIssue("Minyak goreng", food(884, 0, 0, 100)), null);
  assert.match(findNutritionIssue("Rendang", food(950, 20, 5, 90)) ?? "", /900/);
  assert.match(findNutritionIssue("Keripik", food(520, 10, 80, 30)) ?? "", /100 g/);
  assert.match(
    findNutritionIssue("Ayam goreng", food(90, 25, 5, 15)) ?? "",
    /setara 255 kkal/
  );
});

test("findNutritionIssue allows zero only for calorie-free drinks", () => {
  assert.equal(findNutritionIssue("Teh tawar", food(0, 0, 0, 0)), null);
  assert.match(findNutritionIssue("Nasi", food(0, 0, 0, 0)) ?? "", /nol/);
  assert.equal(findNutritionIssue("Bir", food(43, 0.5, 3.6, 0)), null);
});

test("findNutritionIssue accepts nearly every row of measured TKPI data", () => {
  const flagged = tkpiFoods.filter(
    (row) =>
      row.kcal > 0 &&
      findNutritionIssue(
        row.name,
        food(row.kcal, row.protein, row.carbs, row.fat)
      )
  );
  assert.ok(flagged.length / tkpiFoods.length < 0.05, `${flagged.length} rows`);
});

test("repairNutrition derives calories from the macros", () => {
  assert.equal(repairNutrition(food(90, 25, 5, 15)).kcal, 255);
  const fixed = repairNutrition(food(400, 60, 60, 80));
  assert.ok(Math.abs(fixed.proteinG + fixed.carbsG + fixed.fatG - 100) < 0.001);
});

test("isPortionPlausible compares the weight with its unit", () => {
  assert.equal(isPortionPlausible("1½ centong", 225), true);
  assert.equal(isPortionPlausible("1 centong", 900), false);
  assert.equal(isPortionPlausible("2 butir", 110), true);
  assert.equal(isPortionPlausible("1 bungkus", 80), true);
  assert.equal(isPortionPlausible("1 porsi", 0), false);
});

test("guardAnalyzedItem repairs only inconsistent items", () => {
  const rice = {
    name: "Nasi putih",
    portionLabel: "1 centong",
    estimatedGrams: 150,
    calories: 195,
    proteinG: 4,
    carbsG: 43,
    fatG: 0.4,
  };
  assert.equal(guardAnalyzedItem(rice), rice);
  const repaired = guardAnalyzedItem({ ...rice, calories: 600 });
  assert.equal(repaired.check, "nutrition");
  assert.equal(repaired.calories, 192);
  assert.equal(repaired.carbsG, 43);
});
