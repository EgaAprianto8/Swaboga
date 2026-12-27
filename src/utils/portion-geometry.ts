import type { FoodGroupId } from "../data/food-library";

/** Edges of a box as fractions of the photo: left, top, right, bottom. */
export type PhotoBox = readonly [
  left: number,
  top: number,
  right: number,
  bottom: number,
];

/** Cells along each side of a mask. The long side of the photo fills a full side. */
export const MASK_SIZE = 256;

export interface PhotoMasks {
  width: number;
  height: number;
  /** One mask per box, row by row, with 1 where the object is. */
  masks: readonly Uint8Array[];
}

export type SegmentPhoto = (
  base64: string,
  boxes: readonly PhotoBox[]
) => Promise<PhotoMasks>;

/** How the photo was taken. Known only for photos made with the app's own camera. */
export interface CameraPose {
  /** Focal length divided by the long side of the sensor. */
  focalRatio: number;
  /** Angle between the view and straight down, in radians. */
  tilt: number;
}

export interface PhotographedFood {
  name: string;
  group?: FoodGroupId;
  box?: PhotoBox;
  /** A bowl or glass hides how deep the food is. */
  inBowl?: boolean;
}

export interface MeasuredWeight {
  grams: number;
  /** How far the measured weight may move the AI's weight, from 0 to 1. */
  trust: number;
  /** Other food may cover part of this one, so it can only be heavier. */
  partlyHidden: boolean;
}

/** Plates in the Kemenkes photo book measure 22.7 cm against the ruler beside them. */
const PLATE_DIAMETER_CM = 23;
/** Assumed distance from the phone to the food when no plate shows the scale. */
const CAMERA_DISTANCE_CM = 40;
const PLATE_TRUST = 0.5;
const DISTANCE_TRUST = 0.25;

/**
 * Weight from the area in cm², fitted to photos of weighed portions in the
 * Kemenkes photo book. Piled food gets higher as it spreads, so its volume
 * grows with area^1.5. Only groups where this beat the AI's weight are listed.
 */
const GRAMS_FROM_AREA: Partial<Record<FoodGroupId, (area: number) => number>> = {
  pokok: (area) => 0.096 * area ** 1.5,
  nasi_mie_campur: (area) => 0.096 * area ** 1.5,
  hewani_goreng: (area) => 0.71 * area,
};
/** The same plate of noodles weighed 100 to 300 g, depending on how loose it was. */
const NOODLES = /\b(mie|mi|bihun|soun|kwetiau|spag\w*|pasta)\b/i;

const MIN_COS_TILT = Math.cos((70 * Math.PI) / 180);
/** Below this overlap the outline found is not the plate the AI pointed at. */
const MIN_PLATE_MATCH = 0.7;
/** An outline that fills less of its box than this missed most of the food. */
const MIN_BOX_FILL = 0.25;
const MAX_BOX_FILL = 1.2;
const HIDDEN_OVERLAP = 0.05;
const EDGE = 0.01;

const areaOf = ([left, top, right, bottom]: PhotoBox) =>
  Math.max(0, right - left) * Math.max(0, bottom - top);

function overlapOf(a: PhotoBox, b: PhotoBox): number {
  return areaOf([
    Math.max(a[0], b[0]),
    Math.max(a[1], b[1]),
    Math.min(a[2], b[2]),
    Math.min(a[3], b[3]),
  ]);
}

/** Reads the [top, left, bottom, right] from 0 to 1000 that Gemini writes. */
export function readBox(value: unknown): PhotoBox | undefined {
  if (
    !Array.isArray(value) ||
    value.length !== 4 ||
    !value.every((edge) => typeof edge === "number" && Number.isFinite(edge))
  ) {
    return undefined;
  }
  const [top, left, bottom, right] = value.map((edge: number) =>
    Math.min(1, Math.max(0, edge / 1000))
  );
  return right - left >= EDGE && bottom - top >= EDGE
    ? [left, top, right, bottom]
    : undefined;
}

export function canMeasure(food: PhotographedFood): boolean {
  return Boolean(
    food.box &&
      !food.inBowl &&
      food.group &&
      GRAMS_FROM_AREA[food.group] &&
      !NOODLES.test(food.name)
  );
}

/** The box around a mask, in cells. */
function boundsOf(mask: Uint8Array): PhotoBox | null {
  let [left, top, right, bottom] = [MASK_SIZE, MASK_SIZE, 0, 0];
  mask.forEach((inside, cell) => {
    if (!inside) return;
    const x = cell % MASK_SIZE;
    const y = Math.floor(cell / MASK_SIZE);
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + 1);
    bottom = Math.max(bottom, y + 1);
  });
  return right > left ? [left, top, right, bottom] : null;
}

/** Real area in cm² of the cells that `isInside` picks. */
type AreaMeter = (isInside: (x: number, y: number) => boolean) => number;

/**
 * Turns cells into cm² with a pinhole camera looking at a flat table. The far
 * side of the table is seen smaller, so a cell there covers more of it. An
 * infinite focal length leaves that out.
 */
function createAreaMeter(
  cosTilt: number,
  focalRatio: number,
  photoHeight: number,
  toCm2: (sumCells: AreaMeter) => number
): AreaMeter {
  const focal = focalRatio * MASK_SIZE;
  const sinTilt = Math.sqrt(1 - cosTilt ** 2);
  const sumCells: AreaMeter = (isInside) => {
    let sum = 0;
    for (let y = 0; y < photoHeight; y += 1) {
      const slope = (y + 0.5 - photoHeight / 2) / focal;
      const weight = Math.max(0.2, cosTilt + slope * sinTilt) ** -3;
      for (let x = 0; x < MASK_SIZE; x += 1) {
        if (isInside(x, y)) sum += weight;
      }
    }
    return sum;
  };
  const scale = toCm2(sumCells);
  return (isInside) => sumCells(isInside) * scale;
}

function meterFromPlate(
  [left, top, right, bottom]: PhotoBox,
  focalRatio: number,
  photoHeight: number
): AreaMeter {
  const radiusX = (right - left) / 2;
  const radiusY = (bottom - top) / 2;
  // A round plate looks flatter the more the phone is tilted.
  const cosTilt = Math.min(1, Math.max(MIN_COS_TILT, radiusY / radiusX));
  return createAreaMeter(cosTilt, focalRatio, photoHeight, (sumCells) => {
    const plateCells = sumCells(
      (x, y) =>
        ((x + 0.5 - left - radiusX) / radiusX) ** 2 +
          ((y + 0.5 - top - radiusY) / radiusY) ** 2 <=
        1
    );
    return (Math.PI * (PLATE_DIAMETER_CM / 2) ** 2) / plateCells;
  });
}

function meterFromDistance(camera: CameraPose, photoHeight: number): AreaMeter {
  const cosTilt = Math.cos(camera.tilt);
  return createAreaMeter(
    cosTilt,
    camera.focalRatio,
    photoHeight,
    () =>
      ((CAMERA_DISTANCE_CM * cosTilt) / (camera.focalRatio * MASK_SIZE)) ** 2
  );
}

/** The outline of the largest plate that is completely in the photo, in cells. */
function findPlate(
  plates: readonly PhotoBox[],
  masks: readonly Uint8Array[],
  size: { width: number; height: number }
): PhotoBox | undefined {
  return plates
    .flatMap((plate, index): PhotoBox[] => {
      const isWhole =
        plate[0] > EDGE &&
        plate[1] > EDGE &&
        plate[2] < 1 - EDGE &&
        plate[3] < 1 - EDGE;
      if (!isWhole) return [];
      const told: PhotoBox = [
        plate[0] * size.width,
        plate[1] * size.height,
        plate[2] * size.width,
        plate[3] * size.height,
      ];
      const seen = boundsOf(masks[index]);
      if (!seen) return [told];
      const shared = overlapOf(told, seen);
      const match = shared / (areaOf(told) + areaOf(seen) - shared);
      return [match >= MIN_PLATE_MATCH ? seen : told];
    })
    .sort((a, b) => areaOf(b) - areaOf(a))[0];
}

/**
 * Weighs foods by the area they cover. The scale comes from a dinner plate, or
 * else from the focal length, the tilt, and an assumed distance.
 */
export async function measureFoods(
  foods: readonly PhotographedFood[],
  plates: readonly PhotoBox[],
  segment: (boxes: readonly PhotoBox[]) => Promise<PhotoMasks>,
  camera?: CameraPose
): Promise<(MeasuredWeight | undefined)[]> {
  const nothing = foods.map(() => undefined);
  const hasScale =
    plates.length > 0 || (camera && Math.cos(camera.tilt) >= MIN_COS_TILT);
  const targets = foods.flatMap((food, index) =>
    canMeasure(food) ? [{ index, group: food.group!, box: food.box! }] : []
  );
  if (!hasScale || targets.length === 0) return nothing;

  const photo = await segment([...plates, ...targets.map(({ box }) => box)]);
  const cells = MASK_SIZE / Math.max(photo.width, photo.height);
  const size = { width: photo.width * cells, height: photo.height * cells };
  const plate = findPlate(plates, photo.masks, size);
  const meter = plate
    ? // Photos from the gallery may be cropped, which makes any focal length wrong.
      meterFromPlate(plate, camera?.focalRatio ?? Infinity, size.height)
    : camera && meterFromDistance(camera, size.height);
  if (!meter) return nothing;

  const weights: (MeasuredWeight | undefined)[] = nothing;
  targets.forEach(({ index, group, box }, order) => {
    const mask = photo.masks[plates.length + order];
    const fill =
      mask.reduce((sum, inside) => sum + inside, 0) /
      (areaOf(box) * size.width * size.height);
    if (fill < MIN_BOX_FILL || fill > MAX_BOX_FILL) return;
    const area = meter((x, y) => mask[y * MASK_SIZE + x] === 1);
    weights[index] = {
      grams: GRAMS_FROM_AREA[group]!(area),
      trust: plate ? PLATE_TRUST : DISTANCE_TRUST,
      partlyHidden: foods.some(
        (other, at) =>
          at !== index &&
          other.box !== undefined &&
          overlapOf(box, other.box) > HIDDEN_OVERLAP * areaOf(box)
      ),
    };
  });
  return weights;
}

/** Combines the AI's weight with the measured one, as a factor on the AI's weight. */
export function weightFactor(
  estimatedGrams: number,
  { grams, trust, partlyHidden }: MeasuredWeight
): number {
  if (estimatedGrams <= 0) return 1;
  const factor = Math.min(
    2,
    Math.max(0.5, (grams / estimatedGrams) ** trust)
  );
  return partlyHidden ? Math.max(1, factor) : factor;
}
