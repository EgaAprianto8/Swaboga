import assert from "node:assert/strict";
import test from "node:test";

import {
  type CameraPose,
  canMeasure,
  MASK_SIZE,
  measureFoods,
  type PhotoBox,
  readBox,
  weightFactor,
} from "./portion-geometry";

const FOCAL_RATIO = 0.72;
const PHOTO = { width: 3000, height: 4000 };
const WIDTH = (MASK_SIZE * PHOTO.width) / PHOTO.height;
const degrees = (value: number) => (value * Math.PI) / 180;

interface Disc {
  radius: number;
  /** Centre on the table in cm: to the right and away from the camera. */
  at?: readonly [x: number, y: number];
}

/** The mask of a flat disc on a table, found by tracing a ray through each cell. */
function photographDisc(
  { radius, at = [0, 0] }: Disc,
  { tilt, distance }: { tilt: number; distance: number }
): { mask: Uint8Array; box: PhotoBox } {
  const focal = FOCAL_RATIO * MASK_SIZE;
  const mask = new Uint8Array(MASK_SIZE * MASK_SIZE);
  let [left, top, right, bottom] = [WIDTH, MASK_SIZE, 0, 0];
  for (let row = 0; row < MASK_SIZE; row += 1) {
    for (let column = 0; column < WIDTH; column += 1) {
      const right2 = (column + 0.5 - WIDTH / 2) / focal;
      const down = (row + 0.5 - MASK_SIZE / 2) / focal;
      // The camera sits above and in front of the table and looks at its origin.
      const depth =
        (distance * Math.cos(tilt)) / (Math.cos(tilt) + down * Math.sin(tilt));
      const x = depth * right2;
      const y =
        depth * (Math.sin(tilt) - down * Math.cos(tilt)) -
        distance * Math.sin(tilt);
      if (Math.hypot(x - at[0], y - at[1]) > radius) continue;
      mask[row * MASK_SIZE + column] = 1;
      left = Math.min(left, column);
      right = Math.max(right, column + 1);
      top = Math.min(top, row);
      bottom = Math.max(bottom, row + 1);
    }
  }
  return {
    mask,
    box: [left / WIDTH, top / MASK_SIZE, right / WIDTH, bottom / MASK_SIZE],
  };
}

async function weighRice(
  rice: Disc,
  view: { tilt: number; distance: number },
  { plate, camera }: { plate?: Disc; camera?: CameraPose }
) {
  const food = photographDisc(rice, view);
  const plates = plate ? [photographDisc(plate, view)] : [];
  const [weight] = await measureFoods(
    [{ name: "Nasi putih", group: "pokok", box: food.box, inBowl: false }],
    plates.map(({ box }) => box),
    async () => ({ ...PHOTO, masks: [...plates.map((p) => p.mask), food.mask] }),
    camera
  );
  assert.ok(weight);
  return weight;
}

const riceGrams = (radius: number) => 0.096 * (Math.PI * radius ** 2) ** 1.5;
const assertNear = (actual: number, expected: number, share: number) =>
  assert.ok(
    Math.abs(actual / expected - 1) < share,
    `${actual} is not within ${share * 100}% of ${expected}`
  );

test("a plate gives the same weight from any angle and distance", async () => {
  for (const tilt of [0, 30, 50]) {
    for (const distance of [35, 55]) {
      const weight = await weighRice(
        { radius: 6 },
        { tilt: degrees(tilt), distance },
        {
          plate: { radius: 11.5 },
          camera: { focalRatio: FOCAL_RATIO, tilt: degrees(tilt) },
        }
      );
      assertNear(weight.grams, riceGrams(6), 0.08);
    }
  }
});

test("food on the near and far side of the plate weighs the same", async () => {
  const view = { tilt: degrees(45), distance: 40 };
  const scale = {
    plate: { radius: 11.5 },
    camera: { focalRatio: FOCAL_RATIO, tilt: view.tilt },
  };
  const near = await weighRice({ radius: 4, at: [0, -6] }, view, scale);
  const far = await weighRice({ radius: 4, at: [0, 6] }, view, scale);
  assertNear(near.grams, far.grams, 0.08);
});

test("a cropped photo is measured without its focal length", async () => {
  const weight = await weighRice(
    { radius: 6 },
    { tilt: degrees(40), distance: 55 },
    { plate: { radius: 11.5 } }
  );
  assertNear(weight.grams, riceGrams(6), 0.12);
});

test("a larger area weighs more", async () => {
  const view = { tilt: degrees(30), distance: 40 };
  const plate = { radius: 11.5 };
  const small = await weighRice({ radius: 5 }, view, { plate });
  const large = await weighRice({ radius: 8 }, view, { plate });
  assertNear(large.grams / small.grams, (8 / 5) ** 3, 0.05);
});

test("without a plate, focal length, tilt and distance give the scale", async () => {
  for (const tilt of [0, 30, 50]) {
    const weight = await weighRice(
      { radius: 6 },
      { tilt: degrees(tilt), distance: 40 },
      { camera: { focalRatio: FOCAL_RATIO, tilt: degrees(tilt) } }
    );
    assertNear(weight.grams, riceGrams(6), 0.05);
    assert.equal(weight.trust, 0.25);
  }
});

test("nothing is measured without a scale or a suitable food", async () => {
  const box: PhotoBox = [0.3, 0.3, 0.6, 0.6];
  const never = async () => assert.fail("the photo should not be segmented");
  const rice = { name: "Nasi putih", group: "pokok", box, inBowl: false } as const;
  assert.deepEqual(await measureFoods([rice], [], never), [undefined]);
  assert.deepEqual(
    await measureFoods([{ ...rice, inBowl: true }], [box], never),
    [undefined]
  );
  assert.equal(canMeasure({ ...rice, group: "berkuah" }), false);
  assert.equal(canMeasure({ ...rice, box: undefined }), false);
  assert.equal(canMeasure({ ...rice, name: "Mie goreng" }), false);
  assert.equal(canMeasure({ ...rice, name: "Nasi campur bumi" }), true);
});

test("a plate cut off by the photo is not used as the scale", async () => {
  const food = photographDisc({ radius: 5 }, { tilt: 0, distance: 40 });
  const weights = await measureFoods(
    [{ name: "Nasi putih", group: "pokok", box: food.box, inBowl: false }],
    [[0, 0.1, 1, 0.9]],
    async () => ({ ...PHOTO, masks: [new Uint8Array(MASK_SIZE ** 2).fill(1), food.mask] })
  );
  assert.deepEqual(weights, [undefined]);
});

test("an outline that misses the food is ignored", async () => {
  const view = { tilt: 0, distance: 40 };
  const plate = photographDisc({ radius: 11.5 }, view);
  const food = photographDisc({ radius: 6 }, view);
  const weights = await measureFoods(
    [{ name: "Nasi putih", group: "pokok", box: food.box, inBowl: false }],
    [plate.box],
    async () => ({ ...PHOTO, masks: [plate.mask, new Uint8Array(MASK_SIZE ** 2)] })
  );
  assert.deepEqual(weights, [undefined]);
});

test("the measured weight moves the estimate halfway and never far", () => {
  const measured = { trust: 0.5, partlyHidden: false };
  assertNear(weightFactor(100, { ...measured, grams: 225 }), 1.5, 0.001);
  assert.equal(weightFactor(100, { ...measured, grams: 2_000 }), 2);
  assert.equal(weightFactor(100, { ...measured, grams: 1 }), 0.5);
  assert.equal(weightFactor(0, { ...measured, grams: 100 }), 1);
});

test("rice under other food is only made heavier", () => {
  const hidden = { trust: 0.5, partlyHidden: true };
  assert.equal(weightFactor(200, { ...hidden, grams: 100 }), 1);
  assertNear(weightFactor(100, { ...hidden, grams: 225 }), 1.5, 0.001);
});

test("boxes are read in Gemini's order and bad ones are dropped", () => {
  assert.deepEqual(readBox([100, 200, 500, 800]), [0.2, 0.1, 0.8, 0.5]);
  assert.deepEqual(readBox([-20, 0, 1200, 1000]), [0, 0, 1, 1]);
  assert.equal(readBox([500, 200, 100, 800]), undefined);
  assert.equal(readBox([1, 2, 3]), undefined);
  assert.equal(readBox(["1", 2, 3, 4]), undefined);
});
