import assert from "node:assert/strict";
import test from "node:test";

import type { Outline, PhotoBox } from "./photo-outlines";
import {
  type CameraPose,
  learnCameraHeight,
  measureFoods,
  readBox,
  weightFactor,
} from "./portion-geometry";

const FOCAL_RATIO = 0.72;
const PHOTO = { uri: "photo.jpg", width: 3000, height: 4000 };
const RICE_GRAMS_PER_CM2 = 1.25;
const degrees = (value: number) => (value * Math.PI) / 180;

interface Disc {
  radius: number;
  /** Centre on the table in cm: to the right and away from the camera. */
  at?: readonly [x: number, y: number];
}

interface View {
  tilt: number;
  /** From the camera to the middle of the photo, in cm. */
  distance: number;
}

/** The outline of a flat disc on a table, seen by a camera that looks at its origin. */
function photographDisc(
  { radius, at = [0, 0] }: Disc,
  { tilt, distance }: View
): { outline: Outline; box: PhotoBox } {
  const focal = FOCAL_RATIO * PHOTO.height;
  const outline = Array.from({ length: 180 }, (_, step) => {
    const angle = (step / 180) * 2 * Math.PI;
    const x = at[0] + radius * Math.cos(angle);
    const y = at[1] + radius * Math.sin(angle);
    const depth = distance + y * Math.sin(tilt);
    return [
      PHOTO.width / 2 + (focal * x) / depth,
      PHOTO.height / 2 - (focal * y * Math.cos(tilt)) / depth,
    ] as const;
  });
  const xs = outline.map(([x]) => x / PHOTO.width);
  const ys = outline.map(([, y]) => y / PHOTO.height);
  return {
    outline,
    box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
  };
}

const poseOf = ({ tilt }: View, height = 35): CameraPose => ({
  focalRatio: FOCAL_RATIO,
  tilt,
  height,
});

function weighRice(
  rice: Disc,
  view: View,
  { plate, camera }: { plate?: Disc; camera?: CameraPose }
) {
  const food = photographDisc(rice, view);
  const plates = plate ? [photographDisc(plate, view)] : [];
  const { weights, cameraHeight } = measureFoods(
    [{ form: "nasi", box: food.box, outlines: [food.outline] }],
    plates.map(({ box }) => box),
    { ...PHOTO, plates: plates.map(({ outline }) => [outline]), foods: [] },
    camera
  );
  assert.ok(weights[0]);
  return { ...weights[0], cameraHeight };
}

const riceGrams = (radius: number) =>
  RICE_GRAMS_PER_CM2 * Math.PI * radius ** 2;
const assertNear = (actual: number | undefined, expected: number, share: number) =>
  assert.ok(
    actual !== undefined && Math.abs(actual / expected - 1) < share,
    `${actual} is not within ${share * 100}% of ${expected}`
  );

test("a plate gives the same weight from any angle and distance", () => {
  for (const tilt of [0, 30, 50]) {
    for (const distance of [35, 55]) {
      const view = { tilt: degrees(tilt), distance };
      const weight = weighRice({ radius: 6 }, view, {
        plate: { radius: 11.5 },
        camera: poseOf(view),
      });
      assertNear(weight.grams, riceGrams(6), 0.06);
    }
  }
});

test("food on the near and far side of the plate weighs the same", () => {
  const view = { tilt: degrees(45), distance: 40 };
  const scale = { plate: { radius: 11.5 }, camera: poseOf(view) };
  const near = weighRice({ radius: 4, at: [0, -6] }, view, scale);
  const far = weighRice({ radius: 4, at: [0, 6] }, view, scale);
  assertNear(near.grams, far.grams, 0.08);
});

test("a cropped photo is measured without its focal length", () => {
  const weight = weighRice(
    { radius: 6 },
    { tilt: degrees(40), distance: 55 },
    { plate: { radius: 11.5 } }
  );
  assertNear(weight.grams, riceGrams(6), 0.1);
  assert.equal(weight.cameraHeight, undefined);
});

test("without a plate the distance follows the tilt at the same height", () => {
  for (const height of [30, 45]) {
    for (const tilt of [0, 30, 50]) {
      const view = {
        tilt: degrees(tilt),
        distance: height / Math.cos(degrees(tilt)),
      };
      const weight = weighRice({ radius: 6 }, view, {
        camera: poseOf(view, height),
      });
      assertNear(weight.grams, riceGrams(6), 0.05);
      assert.equal(weight.trust, 0.25);
    }
  }
});

test("a plate shows how high the camera was held", () => {
  for (const tilt of [0, 30, 50]) {
    const view = { tilt: degrees(tilt), distance: 50 };
    const { cameraHeight } = weighRice({ radius: 5 }, view, {
      plate: { radius: 11.5 },
      camera: poseOf(view),
    });
    assertNear(cameraHeight, 50 * Math.cos(degrees(tilt)), 0.03);
  }
});

test("the usual height moves slowly towards what photos show", () => {
  assert.equal(learnCameraHeight(35, 45), 38);
  let height = 35;
  for (let photo = 0; photo < 12; photo += 1) {
    height = learnCameraHeight(height, 50);
  }
  assertNear(height, 50, 0.01);
});

test("nothing is measured without a scale, an outline or a visible depth", () => {
  const view = { tilt: 0, distance: 40 };
  const { outline, box } = photographDisc({ radius: 5 }, view);
  const rice = { form: "nasi", box, outlines: [outline] } as const;
  const photo = { ...PHOTO, plates: [], foods: [] };
  const weigh = (food: Parameters<typeof measureFoods>[0][number], camera = poseOf(view)) =>
    measureFoods([food], [], photo, camera).weights[0];
  assert.ok(weigh(rice));
  assert.deepEqual(measureFoods([rice], [], photo).weights, [undefined]);
  assert.equal(weigh(rice, poseOf({ ...view, tilt: degrees(80) })), undefined);
  assert.equal(weigh({ ...rice, outlines: [] }), undefined);
  assert.equal(weigh({ ...rice, inBowl: true }), undefined);
  assert.equal(weigh({ ...rice, form: "cairan" }), undefined);
  assert.equal(weigh({ ...rice, form: undefined }), undefined);
});

test("only a whole plate that the AI also calls a dinner plate is a scale", () => {
  const view = { tilt: 0, distance: 40 };
  const food = photographDisc({ radius: 5 }, view);
  const saucer = photographDisc({ radius: 7 }, view);
  const cutOff = photographDisc({ radius: 40 }, view);
  const rice = { form: "nasi", box: food.box, outlines: [food.outline] } as const;
  const weigh = (told: PhotoBox[], plate: Outline) =>
    measureFoods([rice], told, { ...PHOTO, plates: [[plate]], foods: [] }).weights;
  assert.deepEqual(weigh([], saucer.outline), [undefined]);
  assert.deepEqual(weigh([[0, 0, 1, 1]], cutOff.outline), [undefined]);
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
