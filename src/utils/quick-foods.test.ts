import assert from "node:assert/strict";
import test from "node:test";

import {
  parseCustomQuickFoods,
  pickQuickFoodHistorySuggestions,
  removeCustomQuickFoodItem,
  upsertCustomQuickFood,
} from "./quick-foods";

test("upsertCustomQuickFood deduplicates identical name and portion", () => {
  const list1 = upsertCustomQuickFood([], {
    name: "Kopi Susu Gula Aren",
    portionLabel: "1 gelas",
    calories: 180,
    proteinG: 3,
    carbsG: 24,
    fatG: 7,
  });
  assert.equal(list1.length, 1);

  const list2 = upsertCustomQuickFood(list1, {
    name: "  kopi susu gula aren ",
    portionLabel: "1 Gelas",
    calories: 165,
    proteinG: 3.5,
    carbsG: 20,
    fatG: 6.5,
  });
  assert.equal(list2.length, 1);
  assert.equal(list2[0].calories, 165);
});

test("parseCustomQuickFoods ignores malformed entries safely", () => {
  const parsed = parseCustomQuickFoods(
    JSON.stringify([
      { id: "1", name: "Oatmeal", portionLabel: "1 mangkok", calories: 220, proteinG: 8, carbsG: 36, fatG: 4 },
      { name: "", calories: 100 },
      { name: "Invalid", calories: -10 },
    ])
  );
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].name, "Oatmeal");
  assert.deepEqual(parseCustomQuickFoods("{bad-json"), []);
});

test("removeCustomQuickFoodItem deletes matching id and pickQuickFoodHistorySuggestions excludes already pinned", () => {
  const custom = upsertCustomQuickFood([], {
    name: "Telur Rebus",
    portionLabel: "2 butir",
    calories: 155,
    proteinG: 12.6,
    carbsG: 1.1,
    fatG: 10.6,
  });
  const afterRemove = removeCustomQuickFoodItem(custom, custom[0].id);
  assert.equal(afterRemove.length, 0);

  const suggestions = pickQuickFoodHistorySuggestions(
    [
      {
        foodName: "Telur Rebus",
        portionLabel: "2 butir",
        calories: 155,
        proteinG: 12.6,
        carbsG: 1.1,
        fatG: 10.6,
        source: "manual",
        useCount: 3,
        lastUsedAt: "2026-12-01T00:00:00Z",
      },
      {
        foodName: "Nasi Uduk",
        portionLabel: "1 porsi",
        calories: 380,
        proteinG: 9,
        carbsG: 54,
        fatG: 13,
        source: "ai_text",
        useCount: 2,
        lastUsedAt: "2026-12-01T00:00:00Z",
      },
    ],
    [],
    custom
  );
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].foodName, "Nasi Uduk");
});
