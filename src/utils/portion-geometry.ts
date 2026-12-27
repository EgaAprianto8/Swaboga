import { type FoodFormId, getGramsPerCm2 } from "../data/food-forms";
import {
  areaOf,
  boundsOf,
  fillOutlines,
  MASK_SIZE,
  type Outline,
  overlapOf,
  type PhotoBox,
  type PhotoOutlines,
} from "./photo-outlines";

/** How the photo was taken. Known only for photos made with the app's own camera. */
export interface CameraPose {
  /** Focal length divided by the long side of the sensor. */
  focalRatio: number;
  /** Angle between the view and straight down, in radians. */
  tilt: number;
  /** How high above the table the user usually holds the phone, in cm. */
  height: number;
}

export interface PhotographedFood {
  form?: FoodFormId;
  box?: PhotoBox;
  /** A bowl or glass hides how deep the food is. */
  inBowl?: boolean;
  outlines: readonly Outline[];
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
const PLATE_AREA_CM2 = Math.PI * (PLATE_DIAMETER_CM / 2) ** 2;
const PLATE_TRUST = 0.5;
const HEIGHT_TRUST = 0.25;

/**
 * Used until a photo with a plate shows how the user holds the phone. The
 * distance to the food follows from the tilt: 35 cm from above, 49 cm at 45°.
 */
export const DEFAULT_CAMERA_HEIGHT_CM = 35;
const MIN_CAMERA_HEIGHT_CM = 15;
const MAX_CAMERA_HEIGHT_CM = 90;
/** How much one photo changes the usual height, so an odd one matters little. */
const HEIGHT_LEARNING_RATE = 0.3;

const MIN_COS_TILT = Math.cos((70 * Math.PI) / 180);
/** Below this overlap the outline is not the plate the AI pointed at. */
const MIN_PLATE_MATCH = 0.6;
const HIDDEN_OVERLAP = 0.05;
const EDGE = 0.01;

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

/** Table area behind the cells that `isInside` picks, before the scale is known. */
type AreaMeter = (isInside: (x: number, y: number) => boolean) => number;

/**
 * Sums cells as a pinhole camera sees a flat table. The far side of the table
 * is seen smaller, so a cell there covers more of it. An infinite focal length
 * leaves that out.
 */
function createAreaMeter(
  cosTilt: number,
  focalRatio: number,
  photoHeight: number
): AreaMeter {
  const focal = focalRatio * MASK_SIZE;
  const sinTilt = Math.sqrt(1 - cosTilt ** 2);
  return (isInside) => {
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
}

const insideEllipse =
  ([left, top, right, bottom]: PhotoBox) =>
  (x: number, y: number) =>
    ((2 * x + 1 - left - right) / (right - left)) ** 2 +
      ((2 * y + 1 - top - bottom) / (bottom - top)) ** 2 <=
    1;

/** The largest dinner plate that is completely in the photo, in cells. */
function findPlate(
  told: readonly PhotoBox[],
  { width, height, plates }: PhotoOutlines
): PhotoBox | undefined {
  const cells = MASK_SIZE / Math.max(width, height);
  return plates
    .flatMap((outlines): PhotoBox[] => {
      const [left, top, right, bottom] = boundsOf(outlines);
      const plate: PhotoBox = [
        left / width,
        top / height,
        right / width,
        bottom / height,
      ];
      const isWhole =
        plate[0] > EDGE &&
        plate[1] > EDGE &&
        plate[2] < 1 - EDGE &&
        plate[3] < 1 - EDGE;
      // Only the AI tells a dinner plate from a saucer or a tray.
      const isDinnerPlate = told.some((box) => {
        const shared = overlapOf(box, plate);
        return (
          shared / (areaOf(box) + areaOf(plate) - shared) >= MIN_PLATE_MATCH
        );
      });
      return isWhole && isDinnerPlate
        ? [[left * cells, top * cells, right * cells, bottom * cells]]
        : [];
    })
    .sort((a, b) => areaOf(b) - areaOf(a))[0];
}

export interface PhotoMeasurement {
  weights: (MeasuredWeight | undefined)[];
  /** Height of the camera above the table, when a plate and the lens show it. */
  cameraHeight?: number;
}

/**
 * Weighs foods by the area they cover. The scale comes from a dinner plate, or
 * else from the focal length, the tilt, and the usual height of the phone.
 */
export function measureFoods(
  foods: readonly PhotographedFood[],
  dinnerPlates: readonly PhotoBox[],
  photo: PhotoOutlines,
  camera?: CameraPose
): PhotoMeasurement {
  const photoHeight =
    (photo.height * MASK_SIZE) / Math.max(photo.width, photo.height);
  const cameraMeter =
    camera && Math.cos(camera.tilt) >= MIN_COS_TILT
      ? createAreaMeter(Math.cos(camera.tilt), camera.focalRatio, photoHeight)
      : undefined;
  const focal = (camera?.focalRatio ?? 0) * MASK_SIZE;
  const plate = findPlate(dinnerPlates, photo);

  let measure: AreaMeter;
  let cameraHeight: number | undefined;
  if (plate) {
    // A round plate looks flatter the more the phone is tilted.
    const cosTilt = Math.min(
      1,
      Math.max(MIN_COS_TILT, (plate[3] - plate[1]) / (plate[2] - plate[0]))
    );
    // Photos from the gallery may be cropped, which makes any focal length wrong.
    const meter = createAreaMeter(
      cosTilt,
      camera?.focalRatio ?? Infinity,
      photoHeight
    );
    const scale = PLATE_AREA_CM2 / meter(insideEllipse(plate));
    measure = (isInside) => meter(isInside) * scale;
    if (cameraMeter) {
      const height =
        focal * Math.sqrt(PLATE_AREA_CM2 / cameraMeter(insideEllipse(plate)));
      if (height >= MIN_CAMERA_HEIGHT_CM && height <= MAX_CAMERA_HEIGHT_CM) {
        cameraHeight = height;
      }
    }
  } else if (camera && cameraMeter) {
    const scale = (camera.height / focal) ** 2;
    measure = (isInside) => cameraMeter(isInside) * scale;
  } else {
    return { weights: foods.map(() => undefined) };
  }

  const weights = foods.map(({ form, box, inBowl, outlines }, index) => {
    const gramsPerCm2 = form && getGramsPerCm2(form);
    if (!gramsPerCm2 || !box || inBowl || outlines.length === 0) {
      return undefined;
    }
    const mask = fillOutlines(outlines, photo);
    return {
      grams: gramsPerCm2 * measure((x, y) => mask[y * MASK_SIZE + x] === 1),
      trust: plate ? PLATE_TRUST : HEIGHT_TRUST,
      partlyHidden: foods.some(
        (other, at) =>
          at !== index &&
          other.box !== undefined &&
          overlapOf(box, other.box) > HIDDEN_OVERLAP * areaOf(box)
      ),
    };
  });
  return { weights, cameraHeight };
}

/** Moves the usual height of the phone towards the height in the latest photo. */
export function learnCameraHeight(usual: number, seen: number): number {
  return usual + HEIGHT_LEARNING_RATE * (seen - usual);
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
