import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { MASK_SIZE } from "../utils/portion-geometry";
import {
  fillOutlines,
  readOutlines,
  SegmenterAccountError,
  segmentPhoto,
} from "./food-segmenter";

const PHOTO = { base64: "Zm90bw==", width: 1024, height: 768 };
const SQUARE = [
  [256, 256],
  [512, 256],
  [512, 512],
  [256, 512],
] as const;
const originalFetch = globalThis.fetch;

function countCells(mask: Uint8Array): number {
  return mask.reduce((sum, cell) => sum + cell, 0);
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("readOutlines", () => {
  it("takes the most certain prediction", () => {
    const outlines = readOutlines({
      predictions: [
        { confidence: 0.4, masks: [[[0, 0], [9, 0], [9, 9]]] },
        { confidence: 0.9, masks: [SQUARE] },
      ],
    });
    assert.deepEqual(outlines, [SQUARE]);
  });

  it("ignores answers without a usable outline", () => {
    assert.deepEqual(readOutlines(null), []);
    assert.deepEqual(readOutlines({ predictions: "none" }), []);
    assert.deepEqual(
      readOutlines({ predictions: [{ masks: [[[1, 2], [3, 4]], "x"] }] }),
      []
    );
  });
});

describe("fillOutlines", () => {
  it("fills the inside of an outline on the mask grid", () => {
    const mask = fillOutlines([SQUARE], PHOTO);
    assert.equal(countCells(mask), 64 * 64);
    assert.equal(mask[64 * MASK_SIZE + 64], 1);
    assert.equal(mask[64 * MASK_SIZE + 63], 0);
    assert.equal(mask[128 * MASK_SIZE + 100], 0);
  });

  it("counts overlapping outlines once and stays inside the grid", () => {
    assert.equal(countCells(fillOutlines([SQUARE, SQUARE], PHOTO)), 64 * 64);
    const outside = [[-50, -50], [5000, -50], [5000, 5000], [-50, 5000]] as const;
    assert.equal(
      countCells(fillOutlines([outside], PHOTO)),
      MASK_SIZE * MASK_SIZE
    );
  });

  it("measures a circle within one percent", () => {
    const circle = Array.from({ length: 90 }, (_, step) => {
      const angle = (step / 90) * 2 * Math.PI;
      return [500 + 200 * Math.cos(angle), 400 + 200 * Math.sin(angle)] as const;
    });
    const area = countCells(fillOutlines([circle], PHOTO)) * 16;
    assert.ok(Math.abs(area / (Math.PI * 200 ** 2) - 1) < 0.01);
  });
});

describe("segmentPhoto", () => {
  it("asks once per box, with the centre of the box in pixels", async () => {
    const requests: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = async (url, init) => {
      requests.push({ url: String(url), init: init! });
      return Response.json({ predictions: [{ confidence: 1, masks: [SQUARE] }] });
    };
    const result = await segmentPhoto("key", PHOTO, [
      [0.25, 0.25, 0.5, 0.75],
      [0, 0, 1, 1],
    ]);

    assert.equal(requests.length, 2);
    assert.ok(!requests[0].url.includes("key"));
    assert.equal(
      new Headers(requests[0].init.headers).get("Authorization"),
      "Bearer key"
    );
    const body = JSON.parse(String(requests[0].init.body));
    assert.deepEqual(body.image, { type: "base64", value: PHOTO.base64 });
    assert.deepEqual(body.prompts.prompts, [
      { box: { x: 384, y: 384, width: 256, height: 384 } },
    ]);
    assert.equal(result.width, 1024);
    assert.deepEqual(result.masks.map(countCells), [64 * 64, 64 * 64]);
  });

  it("tells account problems apart from other failures", async () => {
    globalThis.fetch = async () => new Response("", { status: 402 });
    await assert.rejects(
      segmentPhoto("key", PHOTO, [[0, 0, 1, 1]]),
      SegmenterAccountError
    );
    globalThis.fetch = async () => new Response("", { status: 503 });
    await assert.rejects(
      segmentPhoto("key", PHOTO, [[0, 0, 1, 1]]),
      (err) => !(err instanceof SegmenterAccountError)
    );
  });
});
