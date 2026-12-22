import assert from "node:assert/strict";
import test from "node:test";

import { parseNaturalFoodWithTkpiOffline } from "./offline-food-parser";

test("parseNaturalFoodWithTkpiOffline parses Indonesian multi-item meals with portions", () => {
  const result = parseNaturalFoodWithTkpiOffline(
    "Nasi putih 1 centong, 2 telur dadar, dan susu sapi"
  );

  assert.equal(result.items.length, 3);
  assert.ok(result.items[0]?.name.toLowerCase().includes("nasi"));
  assert.ok(result.items[0]?.calories > 200);
  assert.ok(result.items[1]?.name.toLowerCase().includes("telur"));
  assert.ok(result.items[2]?.name.toLowerCase().includes("susu"));
});

test("parseNaturalFoodWithTkpiOffline scales explicit gram input cleanly", () => {
  const result = parseNaturalFoodWithTkpiOffline("Tempe goreng 100g");
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0]?.estimatedGrams, 100);
  assert.equal(result.items[0]?.portionLabel, "100 g");
});

test("parseNaturalFoodWithTkpiOffline splits ampersand '&' cleanly and never gives solid bread liquid units", () => {
  const result = parseNaturalFoodWithTkpiOffline(
    "2 telur dadar, roti putih & susu sapi"
  );
  assert.equal(result.items.length, 3);
  assert.ok(result.items[0]?.name.toLowerCase().includes("telur"));
  assert.ok(result.items[0]?.portionLabel.includes("butir"));

  const bread = result.items[1];
  assert.ok(bread?.name.toLowerCase().includes("roti"));
  assert.ok(!bread?.portionLabel.includes("gelas"));
  assert.ok(!bread?.portionLabel.includes("ml"));
  assert.ok(bread?.portionLabel.includes("potong"));

  const milk = result.items[2];
  assert.ok(milk?.name.toLowerCase().includes("susu"));
  assert.ok(milk?.portionLabel.includes("gelas"));
});

test("parseNaturalFoodWithTkpiOffline reads fractions and decimal commas as one amount", () => {
  const gramsOf = (text: string) =>
    parseNaturalFoodWithTkpiOffline(text).items.map((i) => i.estimatedGrams);

  assert.deepEqual(gramsOf("1/2 porsi nasi putih"), [75]);
  assert.deepEqual(gramsOf("½ porsi nasi putih"), [75]);
  assert.deepEqual(gramsOf("1 1/2 porsi nasi putih"), [225]);
  assert.deepEqual(gramsOf("1,5 porsi nasi putih"), [225]);
  assert.deepEqual(gramsOf("1 porsi nasi putih,2 butir telur"), [150, 110]);
  assert.deepEqual(gramsOf("nasi putih/telur"), [150, 55]);
});

test("parseNaturalFoodWithTkpiOffline reports drinks it only knows as dry leaves or powder", () => {
  const result = parseNaturalFoodWithTkpiOffline(
    "nasi putih, es teh manis, kopi susu"
  );
  assert.deepEqual(result.items.map((i) => i.name), ["Nasi"]);
  assert.deepEqual(result.unmatchedFoods, ["es teh manis", "kopi susu"]);

  const noodles = parseNaturalFoodWithTkpiOffline("mie goreng").items[0];
  assert.doesNotMatch(noodles.name, /kerupuk/i);
});
