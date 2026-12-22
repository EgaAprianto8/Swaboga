import assert from "node:assert/strict";
import test from "node:test";

import { parseOpenFoodFactsResponse } from "../services/open-food-facts";
import { buildProductFromDraft, toBarcodeKey } from "./barcode-product";

const CODE = "8990000000000";

function parse(product: Record<string, unknown>) {
  return parseOpenFoodFactsResponse(CODE, { status: 1, product });
}

test("a product without nutrition data is reported as missing, not as 0 kcal", () => {
  assert.deepEqual(parse({ product_name: "Saori", nutriments: {} }), {
    status: "missing_nutrition",
    barcode: CODE,
    name: "Saori",
  });
  assert.equal(
    parse({ product_name: "X", nutriments: { proteins_100g: 8 } }).status,
    "missing_nutrition"
  );
  assert.equal(
    parse({
      product_name: "X",
      nutriments: { "energy-kcal_100g": 0, fat_100g: 18 },
    }).status,
    "missing_nutrition"
  );
});

test("a real zero-calorie product stays found", () => {
  const res = parse({
    product_name: "Air Mineral",
    nutriments: { "energy-kcal_100g": 0, "energy-kcal_serving": 0 },
  });
  assert.equal(res.status, "found");
  assert.equal(res.status === "found" && res.product.calories, 0);
});

test("values from the prepared columns are read", () => {
  const res = parse({
    product_name: "Ultra Milk",
    serving_size: "250 ml",
    nutriments: {
      "energy-kcal_prepared_100g": 60,
      "energy-kcal_prepared_serving": 150,
      proteins_prepared_serving: 8,
      carbohydrates_prepared_serving: 12,
      fat_prepared_serving: 8,
    },
  });
  assert.ok(res.status === "found");
  assert.equal(res.product.calories, 150);
  assert.equal(res.product.carbsG, 12);
  assert.equal(res.product.portionLabel, "250 ml");
  assert.equal(res.product.macrosComplete, true);
});

test("a nameless product with nutrition is kept, and kJ converts to kcal", () => {
  const res = parse({ nutriments: { energy_100g: 1883 } });
  assert.ok(res.status === "found");
  assert.equal(res.product.name, `Produk ${CODE}`);
  assert.equal(res.product.calories, 450);
  assert.equal(res.product.macrosComplete, false);
});

test("per-100g macros are not mixed into a per-serving product", () => {
  const res = parse({
    product_name: "X",
    nutriments: {
      "energy-kcal_serving": 90,
      "energy-kcal_100g": 450,
      proteins_100g: 8,
    },
  });
  assert.ok(res.status === "found");
  assert.equal(res.product.proteinG, 0);
  assert.equal(res.product.macrosComplete, false);
});

test("UPC-A codes share one key with and without the leading zero", () => {
  assert.equal(toBarcodeKey("753950000254"), toBarcodeKey("0753950000254"));
  assert.notEqual(toBarcodeKey("8998009010613"), toBarcodeKey("8998666001726"));
});

test("the label form accepts decimal commas and rejects blanks", () => {
  const draft = {
    name: " Saori ",
    portionLabel: "",
    calories: "20",
    proteinG: "0,5",
    carbsG: "4",
    fatG: "0",
  };
  const res = buildProductFromDraft(CODE, draft);
  assert.ok(res.ok);
  assert.equal(res.product.name, "Saori");
  assert.equal(res.product.proteinG, 0.5);
  assert.equal(res.product.portionLabel, "1 sajian");

  for (const bad of [
    { name: " " },
    { calories: "" },
    { calories: "9000" },
    { fatG: "" },
    { carbsG: "1-2" },
  ]) {
    assert.equal(buildProductFromDraft(CODE, { ...draft, ...bad }).ok, false);
  }
});
