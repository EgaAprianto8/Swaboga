import assert from "node:assert/strict";
import test from "node:test";

import {
  assignOutlines,
  boundsOf,
  fillOutlines,
  MASK_SIZE,
  type Outline,
  toSvgPath,
} from "./photo-outlines";

const PHOTO = { width: 1024, height: 768 };
const countCells = (mask: Uint8Array) =>
  mask.reduce((sum, cell) => sum + cell, 0);
const rectangle = (
  left: number,
  top: number,
  right: number,
  bottom: number
): Outline => [
  [left, top],
  [right, top],
  [right, bottom],
  [left, bottom],
];
const SQUARE = rectangle(256, 256, 512, 512);

test("fillOutlines fills the inside of an outline on the mask grid", () => {
  const mask = fillOutlines([SQUARE], PHOTO);
  assert.equal(countCells(mask), 64 * 64);
  assert.equal(mask[64 * MASK_SIZE + 64], 1);
  assert.equal(mask[64 * MASK_SIZE + 63], 0);
  assert.equal(mask[128 * MASK_SIZE + 100], 0);
});

test("fillOutlines counts overlaps once and stays inside the grid", () => {
  assert.equal(countCells(fillOutlines([SQUARE, SQUARE], PHOTO)), 64 * 64);
  assert.equal(
    countCells(fillOutlines([rectangle(-50, -50, 5000, 5000)], PHOTO)),
    MASK_SIZE * MASK_SIZE
  );
});

test("fillOutlines measures a circle within one percent", () => {
  const circle = Array.from({ length: 90 }, (_, step) => {
    const angle = (step / 90) * 2 * Math.PI;
    return [500 + 200 * Math.cos(angle), 400 + 200 * Math.sin(angle)] as const;
  });
  const area = countCells(fillOutlines([circle], PHOTO)) * 16;
  assert.ok(Math.abs(area / (Math.PI * 200 ** 2) - 1) < 0.01);
});

test("outlines become a box and an SVG path", () => {
  assert.deepEqual(
    boundsOf([SQUARE, rectangle(600, 100, 700, 300)]),
    [256, 100, 700, 512]
  );
  assert.equal(toSvgPath([[[0, 1], [2, 3], [4, 5]]]), "M0 1L2 3L4 5Z");
});

test("each piece goes to the smallest food box around it", () => {
  const photo = { width: 1000, height: 1000 };
  const rice = rectangle(110, 110, 490, 490);
  const chickenOnRice = rectangle(210, 210, 290, 290);
  const tempeLeft = rectangle(610, 610, 690, 690);
  const tempeRight = rectangle(790, 610, 890, 690);
  const everything = rectangle(100, 100, 900, 700);
  const napkin = rectangle(0, 900, 90, 990);
  assert.deepEqual(
    assignOutlines(
      [[0.1, 0.1, 0.5, 0.5], [0.2, 0.2, 0.3, 0.3], [0.6, 0.6, 0.9, 0.7], undefined],
      {
        ...photo,
        foods: [
          [rice],
          [chickenOnRice],
          [tempeLeft],
          [tempeRight],
          [everything],
          [napkin],
        ],
      }
    ),
    [[rice], [chickenOnRice], [tempeLeft, tempeRight], []]
  );
});

test("a single food gets every piece, even outside its box", () => {
  const pieces = [rectangle(0, 0, 100, 100), rectangle(500, 500, 600, 600)];
  assert.deepEqual(
    assignOutlines([[0, 0, 0.1, 0.1]], {
      ...PHOTO,
      foods: pieces.map((piece) => [piece]),
    }),
    [pieces]
  );
});
