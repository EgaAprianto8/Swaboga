import assert from "node:assert/strict";
import test from "node:test";

import {
  getTkpiCategories,
  getTkpiCount,
  scaleTkpiNutrients,
  searchTkpiFoods,
} from "../data/tkpi";
import {
  isValidBarcode,
  normalizeBarcode,
  parseOpenFoodFactsResponse,
} from "../services/open-food-facts";

test("TKPI curated offline catalog loads > 1,100 foods and excludes unsuitable entries", () => {
  assert.equal(getTkpiCount(), 1117);
  const categories = getTkpiCategories();
  assert.ok(categories.length > 5);

  const asiResults = searchTkpiFoods("susu ibu", "Semua", 20);
  assert.equal(
    asiResults.some((item) => item.id === "tkpi_1057" || /susu ibu/i.test(item.name)),
    false
  );

  const oddDairy = searchTkpiFoods("", "Susu", 20);
  assert.equal(oddDairy[0]?.id, "tkpi_1061");
  assert.equal(
    oddDairy.some((item) => item.id === "tkpi_1057" || item.id === "tkpi_1066"),
    false
  );
});

test("searchTkpiFoods leads with everyday Indonesian foods and whole-word relevance", () => {
  const defaultTop = searchTkpiFoods("", "Semua", 10);
  assert.equal(defaultTop[0]?.id, "tkpi_0022"); // Nasi
  assert.ok(defaultTop.some((item) => /telur/i.test(item.name)));
  assert.ok(defaultTop.some((item) => /ayam/i.test(item.name)));

  const ayamResults = searchTkpiFoods("ayam", "Semua", 10);
  assert.ok(ayamResults.length > 0);
  assert.ok(!/bayam/i.test(ayamResults[0]?.name ?? ""));

  const tempeResults = searchTkpiFoods("tempe", "Semua", 10);
  assert.ok(tempeResults[0]?.name.toLowerCase().startsWith("tempe"));

  const results = searchTkpiFoods("beras giling", "Serealia", 10);
  assert.ok(results.length > 0);
  assert.ok(results.every((item) => item.category === "Serealia"));
  assert.ok(
    results.some((item) => item.name.toLowerCase().includes("beras giling"))
  );

  const nasiPutihResults = searchTkpiFoods("Nasi Putih", "Semua", 5);
  assert.ok(nasiPutihResults.length > 0);
  assert.equal(nasiPutihResults[0]?.name, "Nasi");
});

test("scaleTkpiNutrients scales per-100g nutrients cleanly", () => {
  const scaled = scaleTkpiNutrients(
    {
      id: "tkpi_0001",
      name: "Beras giling, mentah (Rice, raw)",
      category: "Serealia",
      kcal: 357,
      protein: 8.4,
      carbs: 77.1,
      fat: 1.7,
      fiber: 0.2,
    },
    150
  );

  assert.equal(scaled.portionLabel, "150 g");
  assert.equal(scaled.calories, 536);
  assert.equal(scaled.proteinG, 12.6);
  assert.equal(scaled.carbsG, 115.7);
  assert.equal(scaled.fatG, 2.6);
});

test("barcode validation and Open Food Facts parsing handle serving and missing items", () => {
  assert.equal(isValidBarcode(normalizeBarcode(" 8998866200578 ")), true);
  assert.equal(isValidBarcode("abc123"), false);

  const found = parseOpenFoodFactsResponse("8998866200578", {
    status: 1,
    product: {
      product_name_id: "Sedaap Mie Instant Kari Spesial 75 g",
      brands: "Wingsfood",
      serving_size: "76 g",
      nutriments: {
        "energy-kcal_serving": 360,
        proteins_serving: 8,
        carbohydrates_serving: 43,
        fat_serving: 17,
      },
    },
  });

  assert.equal(found.status, "found");
  if (found.status === "found") {
    assert.equal(found.product.name, "Wingsfood Sedaap Mie Instant Kari Spesial 75 g");
    assert.equal(found.product.calories, 360);
    assert.equal(found.product.proteinG, 8);
    assert.equal(found.product.basis, "serving");
  }

  const missing = parseOpenFoodFactsResponse("00000000", { status: 0 });
  assert.equal(missing.status, "not_found");
});
