import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  outlinePhoto,
  readObjects,
  SegmenterAccountError,
} from "./food-segmenter";

const PHOTO = { uri: "a.jpg", base64: "Zm90bw==", width: 1024, height: 768 };
const SQUARE = [[256, 256], [512, 256], [512, 512], [256, 512]];
const SPECK = [[900, 700], [905, 700], [905, 705]];
const found = (text: string, ...predictions: unknown[]) => ({
  echo: { text },
  predictions,
});
const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("readObjects", () => {
  it("keeps certain objects of the asked words, without specks", () => {
    const answer = {
      prompt_results: [
        found("plate", { confidence: 0.9, masks: [SQUARE] }),
        found(
          "food",
          { confidence: 0.8, masks: [SQUARE, SPECK] },
          { confidence: 0.2, masks: [SQUARE] }
        ),
        found("drink", { confidence: 0.6, masks: [SPECK] }),
      ],
    };
    assert.deepEqual(readObjects(answer, ["food", "drink"]), [[SQUARE], [SPECK]]);
  });

  it("ignores answers without a usable outline", () => {
    assert.deepEqual(readObjects(null, ["food"]), []);
    assert.deepEqual(readObjects({ prompt_results: "none" }, ["food"]), []);
    assert.deepEqual(
      readObjects(
        {
          prompt_results: [
            null,
            { predictions: [{ confidence: 1, masks: [SQUARE] }] },
            found("food", { confidence: 1, masks: [[[1, 2], [3, 4]], "x"] }, 5),
          ],
        },
        ["food"]
      ),
      []
    );
  });
});

describe("outlinePhoto", () => {
  it("finds plates and foods with one request", async () => {
    const requests: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = async (url, init) => {
      requests.push({ url: String(url), init: init! });
      return Response.json({
        prompt_results: [
          found("plate", { confidence: 1, masks: [SQUARE] }),
          found("food"),
        ],
      });
    };
    const outlined = await outlinePhoto("key", PHOTO);

    assert.equal(requests.length, 1);
    assert.ok(!requests[0].url.includes("key"));
    assert.equal(
      new Headers(requests[0].init.headers).get("Authorization"),
      "Bearer key"
    );
    const body = JSON.parse(String(requests[0].init.body));
    assert.deepEqual(body.image, { type: "base64", value: PHOTO.base64 });
    assert.deepEqual(
      body.prompts.map(({ text }: { text: string }) => text),
      ["plate", "food", "drink"]
    );
    assert.deepEqual(outlined, {
      uri: "a.jpg",
      width: 1024,
      height: 768,
      plates: [[SQUARE]],
      foods: [],
    });
  });

  it("tells account problems apart from other failures", async () => {
    globalThis.fetch = async () => new Response("", { status: 402 });
    await assert.rejects(outlinePhoto("key", PHOTO), SegmenterAccountError);
    globalThis.fetch = async () => new Response("", { status: 503 });
    await assert.rejects(
      outlinePhoto("key", PHOTO),
      (err) => !(err instanceof SegmenterAccountError)
    );
  });
});
