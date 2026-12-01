import assert from "node:assert/strict";
import test from "node:test";

import { inferFoodVisualKind } from "./food-icon";

test("inferFoodVisualKind maps everyday foods to distinct icon categories", () => {
  assert.equal(inferFoodVisualKind("Scrambled Eggs / Telur dadar"), "egg");
  assert.equal(inferFoodVisualKind("Susu sapi segar 1 gelas"), "dairy");
  assert.equal(inferFoodVisualKind("Nasi putih 1 centong"), "rice");
  assert.equal(inferFoodVisualKind("Ayam goreng dada"), "poultry");
  assert.equal(inferFoodVisualKind("Ikan kembung bakar"), "fish");
  assert.equal(inferFoodVisualKind("Tempe goreng"), "soy");
  assert.equal(inferFoodVisualKind("Sayur bayam bening"), "veggie");
  assert.equal(inferFoodVisualKind("Pisang ambon"), "fruit");
  assert.equal(inferFoodVisualKind("Kopi hitam tanpa gula"), "coffee_tea");
});
