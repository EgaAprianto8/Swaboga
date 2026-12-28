import assert from "node:assert/strict";
import test from "node:test";

import {
  findGroupIssue,
  findLibraryFood,
  FOOD_GROUP_IDS,
  FOOD_GROUPS,
  FOOD_LIBRARY_TEXT,
  type FoodGroup,
  isFoodGroupId,
} from "./food-library";
import { getTkpiFoodById } from "./tkpi";

test("every example exists in TKPI and fits the limits of its group", () => {
  for (const id of FOOD_GROUP_IDS) {
    const group: FoodGroup = FOOD_GROUPS[id];
    for (const [name, tkpiId] of group.examples) {
      const food = getTkpiFoodById(tkpiId);
      assert.ok(food, `${name} (${tkpiId})`);
      assert.equal(findGroupIssue(id, food), null, name);
    }
  }
});

test("the library text lists every group with its figures", () => {
  for (const id of FOOD_GROUP_IDS) {
    assert.ok(FOOD_LIBRARY_TEXT.includes(`- ${id}: `));
  }
  assert.match(FOOD_LIBRARY_TEXT, /nasi putih 180\/3\/39\.8\/0\.3/);
});

test("findGroupIssue catches figures that belong to another kind of food", () => {
  assert.match(
    findGroupIssue("hewani_goreng", { kcal: 180, protein: 3, carbs: 40, fat: 5 }) ?? "",
    /protein 3 g/
  );
  assert.match(
    findGroupIssue("pokok", { kcal: 180, protein: 25, carbs: 15, fat: 2 }) ?? "",
    /protein 25 g/
  );
  assert.equal(
    findGroupIssue("lain", { kcal: 600, protein: 25, carbs: 20, fat: 50 }),
    null
  );
});

test("isFoodGroupId accepts only known groups", () => {
  assert.equal(isFoodGroupId("telur"), true);
  assert.equal(isFoodGroupId("toString"), false);
  assert.equal(isFoodGroupId(undefined), false);
});

test("findLibraryFood ignores size words but no word that changes the food", () => {
  assert.equal(findLibraryFood("2 potong Rendang Sapi")?.food.kcal, 193);
  assert.equal(findLibraryFood("Rendang Sapi A")?.group, "hewani_berbumbu");
  assert.equal(findLibraryFood("Nasi uduk")?.group, "pokok");
  for (const name of ["Tahu goreng isi", "Tumis tempe", "Sop daging sayur", "Potong"]) {
    assert.equal(findLibraryFood(name), undefined, name);
  }
});
