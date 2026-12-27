import assert from "node:assert/strict";
import test from "node:test";

import { addNutrition, parseIdentification } from "./food-photo-layers";

const PLATE = {
  isFood: true,
  dishTitle: "Nasi Ayam",
  notes: "",
  items: [
    {
      name: "Nasi putih",
      alternatives: [],
      portionLabel: "1 centong",
      estimatedGrams: 150,
      portionSure: true,
    },
    {
      name: "Ayam goreng",
      alternatives: ["ayam goreng", "Ayam bakar", "Ayam geprek"],
      portionLabel: "1 potong",
      estimatedGrams: 100,
      portionSure: false,
    },
  ],
};

const row = (id: number, kcal: number, p: number, c: number, f: number) => ({
  id,
  kcalPer100g: kcal,
  proteinPer100g: p,
  carbsPer100g: c,
  fatPer100g: f,
});
const RICE = row(1, 130, 2.7, 28, 0.3);
const FRIED = row(2, 260, 25, 4, 16);
const GRILLED = row(3, 190, 27, 2, 8);

const identify = (value: unknown = PLATE) =>
  parseIdentification(JSON.stringify(value));
const reply = (...foods: unknown[]) => JSON.stringify({ foods });

test("parseIdentification cleans names, portions, and alternatives", () => {
  const { items } = identify();
  assert.deepEqual(items[1].alternatives, ["Ayam bakar"]);
  assert.equal(items[1].portionSure, false);

  const odd = identify({
    ...PLATE,
    items: [
      { name: "Nasi <b>uduk", portionLabel: "1 centong", estimatedGrams: 900, portionSure: true },
      { name: "Sambal", portionSure: true },
      { name: " " },
    ],
  });
  assert.equal(odd.items.length, 2);
  assert.equal(odd.items[0].name, "Nasi b uduk");
  assert.equal(odd.items[0].portionSure, false);
  assert.equal(odd.items[1].estimatedGrams, 100);
  assert.equal(odd.items[1].portionSure, false);
});

test("addNutrition multiplies the figures per 100 g by the weight", async () => {
  let calls = 0;
  const result = await addNutrition(identify(), async (prompt) => {
    calls += 1;
    assert.match(prompt, /1\. Nasi putih\n2\. Ayam goreng\n3\. Ayam bakar/);
    return reply(RICE, FRIED, GRILLED);
  });
  assert.equal(calls, 1);
  assert.equal(result.items[0].calories, 195);
  assert.equal(result.items[0].check, undefined);
  assert.equal(result.items[1].check, "portion");
  assert.deepEqual(
    result.items[1].alternatives?.map((item) => [item.name, item.calories]),
    [["Ayam bakar", 190]]
  );
});

test("addNutrition asks again only for figures that cannot be right", async () => {
  const prompts: string[] = [];
  const result = await addNutrition(identify(), async (prompt) => {
    prompts.push(prompt);
    return prompts.length === 1
      ? reply(row(1, 700, 2.7, 28, 0.3), FRIED)
      : reply(RICE, GRILLED);
  });
  assert.equal(prompts.length, 2);
  assert.match(prompts[1], /1\. Nasi putih \(jawaban sebelumnya salah/);
  assert.match(prompts[1], /3\. Ayam bakar \(jawaban sebelumnya salah: belum/);
  assert.doesNotMatch(prompts[1], /2\. Ayam goreng/);
  assert.equal(result.items[0].calories, 195);
  assert.equal(result.items[0].check, undefined);
});

test("addNutrition repairs and marks figures that stay wrong", async () => {
  let calls = 0;
  const result = await addNutrition(identify(), async () => {
    calls += 1;
    if (calls === 2) throw new Error("503");
    return reply(row(1, 700, 2.7, 28, 0.3), GRILLED);
  });
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].check, "nutrition");
  assert.equal(result.items[0].calories, 188);
  assert.deepEqual(result.unmatchedFoods, ["Ayam goreng"]);
});

test("addNutrition skips the lookup when the photo has no food", async () => {
  const result = await addNutrition(
    identify({ isFood: false, dishTitle: "", notes: "", items: [] }),
    async () => assert.fail("must not ask")
  );
  assert.equal(result.isFood, false);
});
