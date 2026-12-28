import assert from "node:assert/strict";
import test from "node:test";

import {
  chooseFood,
  canStepDown,
  formatQuantity,
  isAdjusted,
  parsePortion,
  setNutrient,
  setWeight,
  stepPortion,
  toAdjustable,
  toItem,
} from "./analyzed-portion";

const rice = {
  name: "Nasi Putih",
  portionLabel: "1 centong (150 g)",
  estimatedGrams: 150,
  calories: 195,
  proteinG: 4,
  carbsG: 43,
  fatG: 0.4,
};

test("parsePortion reads whole, decimal, and fractional amounts", () => {
  assert.deepEqual(parsePortion("1 centong (150 g)"), { quantity: 1, unit: "centong" });
  assert.deepEqual(parsePortion("1,5 porsi"), { quantity: 1.5, unit: "porsi" });
  assert.deepEqual(parsePortion("1½ centong"), { quantity: 1.5, unit: "centong" });
  assert.deepEqual(parsePortion("½ potong"), { quantity: 0.5, unit: "potong" });
  assert.deepEqual(parsePortion("1/2 mangkuk"), { quantity: 0.5, unit: "mangkuk" });
  assert.deepEqual(parsePortion("1 1/2 mangkuk"), { quantity: 1.5, unit: "mangkuk" });
  assert.deepEqual(parsePortion("2 butir dengan bumbu"), {
    quantity: 2,
    unit: "butir dengan bumbu",
  });
  assert.deepEqual(parsePortion("150g"), { quantity: 150, unit: "g" });
});

test("parsePortion refuses labels that are not one amount", () => {
  for (const label of ["secukupnya", "2-3 potong", "1 centong + 1 potong", "0 porsi", ""]) {
    assert.equal(parsePortion(label), null, label);
  }
});

test("formatQuantity writes quarters as fractions", () => {
  assert.equal(formatQuantity(0.5), "½");
  assert.equal(formatQuantity(2.25), "2¼");
  assert.equal(formatQuantity(3), "3");
  assert.equal(formatQuantity(1.3), "1,3");
});

test("stepPortion moves household portions by half and restores the original figures", () => {
  const more = stepPortion(toAdjustable(rice), 1);
  assert.deepEqual(toItem(more), {
    name: "Nasi Putih",
    portionLabel: "1½ centong",
    estimatedGrams: 225,
    calories: 293,
    proteinG: 6,
    carbsG: 64.5,
    fatG: 0.6,
  });
  const back = toItem(stepPortion(more, -1));
  assert.equal(back.calories, 195);
  assert.equal(back.portionLabel, "1 centong");
});

test("stepPortion never reaches zero", () => {
  const half = stepPortion(toAdjustable(rice), -1);
  assert.equal(toItem(half).portionLabel, "½ centong");
  assert.equal(canStepDown(half), false);
  assert.equal(stepPortion(half, -1), half);
});

test("stepPortion falls back to grams when the label has no single amount", () => {
  const loose = toAdjustable({ ...rice, portionLabel: "secukupnya" });
  assert.equal(toItem(stepPortion(loose, 1)).portionLabel, "175 g");
});

test("setWeight scales nutrition, caps the weight, and keeps unknown weights usable", () => {
  const heavier = toItem(setWeight(toAdjustable(rice), 225));
  assert.equal(heavier.calories, 293);
  assert.equal(heavier.portionLabel, "225 g");
  assert.equal(toItem(setWeight(toAdjustable(rice), 99_999)).estimatedGrams, 5_000);
  const unknown = toAdjustable({ ...rice, estimatedGrams: 0 });
  assert.equal(toItem(setWeight(unknown, 200)).calories, 195);
});

test("setNutrient keeps the typed figure as the new basis", () => {
  const edited = setNutrient(stepPortion(toAdjustable(rice), 1), "calories", 300);
  assert.equal(toItem(edited).calories, 300);
  assert.equal(toItem(edited).portionLabel, "1½ centong");
  assert.equal(toItem(edited, 2).calories, 600);
});

test("the whole-plate factor reaches the label and every figure", () => {
  const doubled = toItem(toAdjustable(rice), 2);
  assert.equal(doubled.portionLabel, "2 centong");
  assert.equal(doubled.calories, 390);
  assert.equal(doubled.estimatedGrams, 300);
  const loose = toAdjustable({ ...rice, portionLabel: "secukupnya" });
  assert.equal(toItem(loose, 0.5).portionLabel, "½ × secukupnya");
});

test("chooseFood keeps the weight the user already set", () => {
  const fried = {
    name: "Ayam goreng",
    portionLabel: "1 potong",
    estimatedGrams: 100,
    calories: 260,
    proteinG: 25,
    carbsG: 4,
    fatG: 16,
  };
  const grilled = { ...fried, name: "Ayam bakar", calories: 190 };
  const chosen = chooseFood(stepPortion(toAdjustable(fried), 1), grilled);
  assert.equal(toItem(chosen).name, "Ayam bakar");
  assert.equal(toItem(chosen).estimatedGrams, 150);
  assert.equal(toItem(chosen).calories, 285);
  assert.equal(toItem(chosen).portionLabel, "1½ potong");
});

test("isAdjusted notices a portion the user has set", () => {
  const food = toAdjustable(rice);
  assert.equal(isAdjusted(food), false);
  assert.equal(isAdjusted(stepPortion(food, 1)), true);
  assert.equal(isAdjusted(setWeight(food, 200)), true);
});
