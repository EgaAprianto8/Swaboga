import polygonClipping, { type Polygon } from "polygon-clipping";

/** Edges of a box as fractions of the photo: left, top, right, bottom. */
export type PhotoBox = readonly [
  left: number,
  top: number,
  right: number,
  bottom: number,
];

export type Point = readonly [x: number, y: number];

/** A closed line around an object, in pixels of the outlined photo. */
export type Outline = readonly Point[];

export interface PhotoOutlines {
  /** The photo that was outlined, which may be smaller than the original. */
  uri: string;
  width: number;
  height: number;
  /** Each plate or piece of food, as the outlines it consists of. */
  plates: readonly (readonly Outline[])[];
  foods: readonly (readonly Outline[])[];
}

/** Cells along each side of a mask. The long side of the photo fills a full side. */
export const MASK_SIZE = 256;

const MIN_OUTLINE_SHARE = 0.01;
const MIN_SHARE_IN_BOX = 0.8;
const MIN_SHARE_OF_MISSED = 0.5;
/** Boxes from the AI are often a little too tight. */
const BOX_MARGIN = 0.02;

export const areaOf = ([left, top, right, bottom]: PhotoBox) =>
  Math.max(0, right - left) * Math.max(0, bottom - top);

export function overlapOf(a: PhotoBox, b: PhotoBox): number {
  return areaOf([
    Math.max(a[0], b[0]),
    Math.max(a[1], b[1]),
    Math.min(a[2], b[2]),
    Math.min(a[3], b[3]),
  ]);
}

/** How alike two boxes are, from 0 (apart) to 1 (the same). */
export function matchOf(a: PhotoBox, b: PhotoBox): number {
  const shared = overlapOf(a, b);
  return shared / (areaOf(a) + areaOf(b) - shared);
}

/** The box around outlines, in the same pixels. */
export function boundsOf(outlines: readonly Outline[]): PhotoBox {
  let [left, top, right, bottom] = [Infinity, Infinity, 0, 0];
  for (const [x, y] of outlines.flat()) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  return [left, top, right, bottom];
}

export function toSvgPath(outlines: readonly Outline[]): string {
  return outlines
    .map((outline) => `M${outline.map((point) => point.join(" ")).join("L")}Z`)
    .join("");
}

/** Marks the cells whose centre lies inside the outlines, but not in a hole. */
export function fillOutlines(
  outlines: readonly Outline[],
  photo: { width: number; height: number }
): Uint8Array {
  const cell = Math.max(photo.width, photo.height) / MASK_SIZE;
  const mask = new Uint8Array(MASK_SIZE * MASK_SIZE);
  for (let row = 0; row < MASK_SIZE; row += 1) {
    const y = (row + 0.5) * cell;
    const crossings: number[] = [];
    for (const outline of outlines) {
      outline.forEach(([x1, y1], index) => {
        const [x2, y2] = outline[(index + 1) % outline.length];
        if (y1 <= y !== y2 <= y) {
          crossings.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
        }
      });
    }
    crossings.sort((a, b) => a - b);
    for (let pair = 0; pair + 1 < crossings.length; pair += 2) {
      const first = Math.max(0, Math.ceil(crossings[pair] / cell - 0.5));
      const last = Math.min(
        MASK_SIZE - 1,
        Math.floor(crossings[pair + 1] / cell - 0.5)
      );
      if (last >= first) {
        mask.fill(1, row * MASK_SIZE + first, row * MASK_SIZE + last + 1);
      }
    }
  }
  return mask;
}

/** Leaves out outlines that are specks next to the largest one. */
export function dropSpecks(outlines: readonly Outline[]): Outline[] {
  const sizes = outlines.map((outline) => areaOf(boundsOf([outline])));
  const smallest = MIN_OUTLINE_SHARE * Math.max(...sizes);
  return outlines.filter((_, index) => sizes[index] > smallest);
}

/**
 * Gives every spot to one food only. Where foods overlap, the smaller one lies
 * on top. The outlines of a food then no longer cross each other, and an
 * outline inside another one is a hole.
 */
export function separateFoods(
  foods: readonly (readonly Outline[])[]
): Outline[][] {
  const sizes = foods.map((food) => areaOf(boundsOf(food)));
  const shapes = foods.map((food) =>
    food.map((outline): Polygon => [outline.map(([x, y]) => [x, y])])
  );
  return shapes.map((shape, index) => {
    if (shape.length === 0) return [];
    const onTop = shapes.filter((_, other) => sizes[other] < sizes[index]);
    try {
      const { difference, union } = polygonClipping;
      return dropSpecks(difference(union(shape), ...onTop).flat());
    } catch {
      // Rarely the outlines are too tangled to be cut.
      return [...foods[index]];
    }
  });
}

/**
 * Gives every outlined piece to the food whose box contains it. Where boxes
 * lie on top of each other, the smallest one wins, so chicken on rice stays
 * chicken. Outlines around several foods at once belong to none of them. A
 * single food gets every piece, because its box often holds only one of them.
 */
export function assignOutlines(
  boxes: readonly (PhotoBox | undefined)[],
  { width, height, foods }: Pick<PhotoOutlines, "width" | "height" | "foods">
): Outline[][] {
  if (boxes.length === 1) return [foods.flat()];
  const findOwner = (food: readonly Outline[], minShare: number) => {
    const points = food.flat();
    let owner = -1;
    let smallest = Infinity;
    boxes.forEach((box, index) => {
      if (!box || areaOf(box) >= smallest) return;
      const [left, top, right, bottom] = box;
      const inside = points.filter(
        ([x, y]) =>
          x >= (left - BOX_MARGIN) * width &&
          x <= (right + BOX_MARGIN) * width &&
          y >= (top - BOX_MARGIN) * height &&
          y <= (bottom + BOX_MARGIN) * height
      ).length;
      if (inside >= minShare * points.length) {
        owner = index;
        smallest = areaOf(box);
      }
    });
    return owner;
  };

  const assigned: Outline[][] = boxes.map(() => []);
  const left = foods.filter((food) => {
    const owner = findOwner(food, MIN_SHARE_IN_BOX);
    if (owner >= 0) assigned[owner].push(...food);
    return owner < 0;
  });
  // A box can be far too tight, so a food without any piece takes these too.
  const missed = assigned.map((own) => own.length === 0);
  for (const food of left) {
    const owner = findOwner(food, MIN_SHARE_OF_MISSED);
    if (missed[owner]) assigned[owner].push(...food);
  }
  return assigned;
}
