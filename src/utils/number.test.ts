import assert from "node:assert/strict";
import test from "node:test";

import { formatNumber, formatWeight, parseDecimalInput } from "./number";

test("parseDecimalInput accepts comma and dot decimals", () => {
  assert.equal(parseDecimalInput("65,5"), 65.5);
  assert.equal(parseDecimalInput(" 65.5 "), 65.5);
  assert.equal(parseDecimalInput("0"), 0);
});

test("parseDecimalInput rejects empty and invalid text", () => {
  assert.ok(Number.isNaN(parseDecimalInput("")));
  assert.ok(Number.isNaN(parseDecimalInput("abc")));
});

test("formatNumber uses Indonesian separators", () => {
  assert.equal(formatNumber(2197), "2.197");
  assert.equal(formatNumber(1234567.25, 1), "1.234.567,3");
  assert.equal(formatNumber(28.1, 1), "28,1");
  assert.equal(formatNumber(28, 1), "28");
  assert.equal(formatNumber(-1500), "-1.500");
  assert.equal(formatNumber(-0.2), "0");
});

test("formatWeight always keeps one decimal", () => {
  assert.equal(formatWeight(66), "66,0");
  assert.equal(formatWeight(65.5), "65,5");
});
