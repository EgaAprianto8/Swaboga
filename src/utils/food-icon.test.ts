import assert from "node:assert/strict";
import test from "node:test";

import { inferFoodArt, inferFoodVisualKind } from "./food-icon";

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

test("inferFoodArt prefers the dish drawing over the general kind", () => {
  assert.equal(inferFoodArt("Gado-gado"), "gado");
  assert.equal(inferFoodArt("Pisang ambon"), "pisang");
  assert.equal(inferFoodArt("Bakso sapi"), "kuah");
  assert.equal(inferFoodArt("Telur ayam rebus"), "telur-rebus");
  assert.equal(inferFoodArt("Telur dadar"), "telur");
  assert.equal(inferFoodArt("Sesuatu yang asing"), "piring-kecil");
});
