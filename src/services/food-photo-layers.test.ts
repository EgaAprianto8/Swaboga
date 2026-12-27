import assert from "node:assert/strict";
import test from "node:test";

import { MASK_SIZE, type PhotoBox } from "../utils/portion-geometry";
import {
  applyMeasuredWeights,
  checkEstimatedFoods,
  type EstimatedFood,
  PHOTO_INSTRUCTION,
  readOtherName,
} from "./food-photo-layers";

const RICE: EstimatedFood = {
  name: "Nasi putih",
  portionLabel: "1 centong",
  estimatedGrams: 150,
  calories: 195,
  proteinG: 4,
  carbsG: 42,
  fatG: 0.5,
};
const CHICKEN: EstimatedFood = {
  name: "Ayam goreng",
  portionLabel: "1 potong",
  estimatedGrams: 100,
  calories: 260,
  proteinG: 25,
  carbsG: 4,
  fatG: 16,
};

const row = (id: number, kcal: number, p: number, c: number, f: number) => ({
  id,
  kcalPer100g: kcal,
  proteinPer100g: p,
  carbsPer100g: c,
  fatPer100g: f,
});
const reply = (...foods: unknown[]) => JSON.stringify({ foods });

test("readOtherName skips the same name and unusable answers", () => {
  assert.equal(
    readOtherName("Ayam goreng", ["ayam goreng", 5, " ", "Ayam <b>bakar"]),
    "Ayam b bakar"
  );
  assert.equal(readOtherName("Ayam goreng", undefined), undefined);
});

test("checkEstimatedFoods asks nothing when every figure is plausible", async () => {
  const foods = await checkEstimatedFoods([RICE, CHICKEN], async () =>
    assert.fail("must not ask")
  );
  assert.deepEqual(foods, [RICE, CHICKEN]);
});

test("checkEstimatedFoods looks up wrong figures and other names together", async () => {
  const prompts: string[] = [];
  const foods = await checkEstimatedFoods(
    [
      { ...RICE, calories: 900 },
      { ...CHICKEN, otherName: "Ayam bakar" },
    ],
    async (prompt) => {
      prompts.push(prompt);
      return reply(row(1, 190, 27, 2, 8), row(2, 130, 2.7, 28, 0.3));
    }
  );
  assert.equal(prompts.length, 1);
  assert.match(
    prompts[0],
    /1\. Ayam bakar\n2\. Nasi putih \(jawaban sebelumnya salah/
  );
  assert.equal(foods[0].calories, 195);
  assert.equal(foods[0].check, undefined);
  assert.equal(foods[1].calories, 260);
  assert.deepEqual(
    foods[1].alternatives?.map((item) => [item.name, item.calories]),
    [["Ayam bakar", 190]]
  );
});

test("checkEstimatedFoods hides another name with about the same calories", async () => {
  const [food] = await checkEstimatedFoods(
    [{ ...RICE, otherName: "Nasi merah" }],
    async () => reply(row(1, 125, 2.7, 27, 0.5))
  );
  assert.equal(food.alternatives, undefined);
});

test("checkEstimatedFoods repairs and marks foods when the lookup fails", async () => {
  const [rice, chicken] = await checkEstimatedFoods(
    [
      { ...RICE, calories: 900 },
      { ...CHICKEN, estimatedGrams: 100, otherName: "Ayam bakar" },
    ],
    async () => {
      throw new Error("503");
    }
  );
  assert.equal(rice.check, "nutrition");
  assert.ok(rice.calories < 200);
  assert.deepEqual(chicken, CHICKEN);
});

test("checkEstimatedFoods marks a weight that does not fit its unit", async () => {
  const [rice] = await checkEstimatedFoods(
    [{ ...RICE, estimatedGrams: 900, calories: 1170, proteinG: 24, carbsG: 252, fatG: 3 }],
    async () => assert.fail("must not ask")
  );
  assert.equal(rice.check, "portion");
});

test("checkEstimatedFoods asks again when a food does not fit its group", async () => {
  const starchy: EstimatedFood = {
    ...CHICKEN,
    group: "hewani_goreng",
    calories: 210,
    proteinG: 5,
    carbsG: 40,
    fatG: 5,
  };
  const prompts: string[] = [];
  const [fixed] = await checkEstimatedFoods([starchy], async (prompt) => {
    prompts.push(prompt);
    return reply(row(1, 260, 25, 4, 16));
  });
  assert.match(prompts[0], /Ayam goreng \(jawaban sebelumnya salah: protein 5 g/);
  assert.deepEqual(fixed, CHICKEN);

  const [kept] = await checkEstimatedFoods([starchy], async () =>
    reply(row(1, 215, 6, 40, 5))
  );
  assert.equal(kept.calories, 210);
  assert.equal(kept.check, "nutrition");
});

test("PHOTO_INSTRUCTION carries the library with every photo", () => {
  assert.match(PHOTO_INSTRUCTION, /PUSTAKA MAKANAN INDONESIA/);
  assert.match(PHOTO_INSTRUCTION, /- hewani_goreng: /);
});

/** Fills each box completely, on a square photo. */
const segmentBoxes = async (boxes: readonly PhotoBox[]) => ({
  width: 1000,
  height: 1000,
  masks: boxes.map(([left, top, right, bottom]) =>
    Uint8Array.from({ length: MASK_SIZE ** 2 }, (_, cell) => {
      const x = ((cell % MASK_SIZE) + 0.5) / MASK_SIZE;
      const y = (Math.floor(cell / MASK_SIZE) + 0.5) / MASK_SIZE;
      return x > left && x < right && y > top && y < bottom ? 1 : 0;
    })
  ),
});
const PLATE: PhotoBox = [0.1, 0.1, 0.9, 0.9];

test("measured rice changes weight, calories and portion together", async () => {
  const rice: EstimatedFood = {
    ...RICE,
    group: "pokok",
    box: [0.2, 0.2, 0.8, 0.8],
  };
  const [food] = await applyMeasuredWeights([rice], [PLATE], segmentBoxes);
  assert.ok(food.estimatedGrams > 200 && food.estimatedGrams < 300);
  assert.equal(food.portionLabel, `${food.estimatedGrams} g`);
  assert.ok(
    Math.abs(food.calories / food.estimatedGrams - RICE.calories / 150) < 0.01
  );
});

test("a small difference or an unmeasurable food keeps the estimate", async () => {
  const rice: EstimatedFood = {
    ...RICE,
    group: "pokok",
    box: [0.29, 0.29, 0.71, 0.71],
  };
  const soup: EstimatedFood = { ...CHICKEN, group: "berkuah", box: PLATE };
  assert.deepEqual(
    await applyMeasuredWeights([rice, soup], [PLATE], segmentBoxes),
    [rice, soup]
  );
});

test("a weight far from the measurement is marked for checking", async () => {
  const rice: EstimatedFood = {
    ...RICE,
    group: "pokok",
    box: [0.42, 0.42, 0.58, 0.58],
  };
  const [food] = await applyMeasuredWeights([rice], [PLATE], segmentBoxes);
  assert.equal(food.check, "portion");
});
