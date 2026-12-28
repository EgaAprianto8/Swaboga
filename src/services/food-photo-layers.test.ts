import assert from "node:assert/strict";
import test from "node:test";

import {
  boundsOf,
  type Outline,
  type PhotoBox,
  type PhotoOutlines,
} from "../utils/photo-outlines";
import {
  applyOutlines,
  checkEstimatedFoods,
  type EstimatedFood,
  linkOutlines,
  PHOTO_INSTRUCTION,
  readOtherName,
} from "./food-photo-layers";

const RICE: EstimatedFood = {
  name: "Nasi jagung",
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
  assert.equal(
    readOtherName("Tumis tempe buncis", ["Tumis buncis dan tempe", "Oseng tempe"]),
    "Oseng tempe"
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
    /1\. Ayam bakar\n2\. Nasi jagung \(jawaban sebelumnya salah/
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

test("checkEstimatedFoods uses the library's figures for a food it lists", async () => {
  const tofu: EstimatedFood = {
    name: "Tahu Goreng",
    portionLabel: "1 potong",
    estimatedGrams: 50,
    calories: 115,
    proteinG: 9.7,
    carbsG: 2.5,
    fatG: 8.5,
    group: "gorengan_kerupuk",
  };
  const filled = { ...tofu, name: "Tahu goreng isi", group: undefined };
  const foods = await checkEstimatedFoods([tofu, filled], async () =>
    assert.fail("must not ask")
  );
  assert.deepEqual(
    foods.map(({ calories, proteinG, check }) => [calories, proteinG, check]),
    [
      [58, 4.9, undefined],
      [115, 9.7, undefined],
    ]
  );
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
  assert.match(PHOTO_INSTRUCTION, /- umbi_utuh: /);
});

const outlineOf = ([left, top, right, bottom]: PhotoBox): Outline =>
  [[left, top], [right, top], [right, bottom], [left, bottom]].map(
    ([x, y]) => [x * 1000, y * 1000] as const
  );
const PLATE: PhotoBox = [0.1, 0.1, 0.9, 0.9];

const PHOTO: PhotoOutlines = {
  uri: "photo.jpg",
  width: 1000,
  height: 1000,
  plates: [[outlineOf(PLATE)]],
  foods: [],
};

/** Outlines each food box completely, on a square photo with one plate. */
const measure = (...foods: EstimatedFood[]) =>
  applyOutlines(
    foods.map((food) => ({
      ...food,
      outlines: food.box ? [outlineOf(food.box)] : [],
    })),
    [PLATE],
    PHOTO
  ).foods;

test("measured rice changes weight, calories and portion together", () => {
  const [food] = measure({ ...RICE, form: "nasi", box: [0.2, 0.2, 0.8, 0.8] });
  assert.ok(food.estimatedGrams > 200 && food.estimatedGrams < 300);
  assert.equal(food.portionLabel, `${food.estimatedGrams} g`);
  assert.ok(
    Math.abs(food.calories / food.estimatedGrams - RICE.calories / 150) < 0.01
  );
});

test("only foods beside one without outlines are outlined again", async () => {
  const cucumber = { ...CHICKEN, box: [0.85, 0.85, 0.95, 0.95] } as const;
  const rice = { ...RICE, box: [0.2, 0.3, 0.8, 0.8] } as const;
  const chicken = { ...CHICKEN, box: [0.3, 0.2, 0.7, 0.4] } as const;
  const slices = [outlineOf(cucumber.box)];
  const together = [outlineOf(rice.box)];
  const apart = [[outlineOf([0.2, 0.4, 0.8, 0.8])], [outlineOf(chicken.box)]];
  const asked: unknown[] = [];
  const link = async (foods: Outline[][], again?: Outline[][]) =>
    (
      await linkOutlines(
        [rice, chicken, cucumber],
        { ...PHOTO, foods },
        async (_, boxes) => {
          asked.push(boxes);
          return again;
        }
      )
    ).map(({ outlines = [] }) => outlines.length > 0 && boundsOf(outlines));
  const bounds = [...apart, slices].map(boundsOf);

  assert.deepEqual(await link([together, slices], apart), bounds);
  assert.deepEqual(asked, [[rice.box, chicken.box]]);
  assert.deepEqual(await link([together, slices]), [
    boundsOf(together),
    false,
    boundsOf(slices),
  ]);
  asked.length = 0;
  assert.deepEqual(await link([...apart, slices]), bounds);
  assert.deepEqual(asked, [], "foods with their own outlines need no request");
});

test("a small difference or an unmeasurable food keeps the estimate", () => {
  const rice: EstimatedFood = {
    ...RICE,
    form: "nasi",
    box: [0.12, 0.3, 0.52, 0.7],
  };
  const soup: EstimatedFood = {
    ...CHICKEN,
    form: "cairan",
    box: [0.6, 0.3, 0.8, 0.7],
  };
  const unseen: EstimatedFood = { ...CHICKEN, form: "ayam_daging" };
  assert.deepEqual(measure(rice, soup, unseen), [
    { ...rice, outlines: [outlineOf(rice.box!)] },
    { ...soup, outlines: [outlineOf(soup.box!)] },
    { ...unseen, outlines: [] },
  ]);
});

test("a weight far from the measurement is marked for checking", () => {
  const [food] = measure({
    ...RICE,
    form: "nasi",
    box: [0.42, 0.42, 0.58, 0.58],
  });
  assert.equal(food.check, "portion");
});
