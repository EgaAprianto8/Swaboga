import assert from "node:assert/strict";
import test from "node:test";

import { parseDecimalInput } from "./number";

test("parseDecimalInput accepts comma and dot decimals", () => {
  assert.equal(parseDecimalInput("65,5"), 65.5);
  assert.equal(parseDecimalInput(" 65.5 "), 65.5);
  assert.equal(parseDecimalInput("0"), 0);
});

test("parseDecimalInput rejects empty and invalid text", () => {
  assert.ok(Number.isNaN(parseDecimalInput("")));
  assert.ok(Number.isNaN(parseDecimalInput("abc")));
});
