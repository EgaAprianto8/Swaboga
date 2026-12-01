import assert from "node:assert/strict";
import test from "node:test";

import {
  parseFoodAnalysisOutput,
  stripBase64DataPrefix,
} from "../services/food-photo-analyzer";

test("stripBase64DataPrefix removes data URI header cleanly", () => {
  assert.equal(
    stripBase64DataPrefix("data:image/jpeg;base64,abc123=="),
    "abc123=="
  );
  assert.equal(stripBase64DataPrefix("  rawbase64  "), "rawbase64");
});

test("parseFoodAnalysisOutput parses structured meal breakdown and clamps negatives", () => {
  const payload = JSON.stringify({
    isFood: true,
    dishTitle: "Nasi Ayam Goreng & Tempe",
    confidence: "high",
    notes: "Mengandung minyak goreng pada ayam dan tempe.",
    items: [
      {
        name: "Nasi Putih",
        portionLabel: "1 centong",
        estimatedGrams: 150,
        calories: 195.4,
        proteinG: 4.12,
        carbsG: 43,
        fatG: -2,
      },
      {
        name: "Ayam Goreng Paha",
        portionLabel: "1 potong",
        estimatedGrams: 95,
        calories: 245,
        proteinG: 21.5,
        carbsG: 2,
        fatG: 16.4,
      },
    ],
  });

  const parsed = parseFoodAnalysisOutput("```json\n" + payload + "\n```");
  assert.equal(parsed.isFood, true);
  assert.equal(parsed.dishTitle, "Nasi Ayam Goreng & Tempe");
  assert.equal(parsed.confidence, "high");
  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.items[0].calories, 195);
  assert.equal(parsed.items[0].proteinG, 4.1);
  assert.equal(parsed.items[0].fatG, 0);
});

test("parseFoodAnalysisOutput throws friendly error on invalid JSON", () => {
  assert.throws(
    () => parseFoodAnalysisOutput("not valid json"),
    /Format jawaban analisis tidak valid/
  );
});
