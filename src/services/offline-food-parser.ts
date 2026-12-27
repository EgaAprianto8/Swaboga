import {
  scaleTkpiNutrients,
  searchTkpiFoods,
  type TkpiFoodItem,
} from "../data/tkpi";
import type {
  AnalyzedFoodItem,
  FoodPhotoAnalysisResult,
} from "./food-photo-analyzer";

const WORD_NUMBERS: Record<string, number> = {
  setengah: 0.5,
  separuh: 0.5,
  satu: 1,
  sebuah: 1,
  sepiring: 1,
  seporsi: 1,
  secentong: 1,
  segelas: 1,
  semangkuk: 1,
  sebutir: 1,
  sepotong: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
};

const UNIT_DEFAULT_GRAMS: Record<string, number> = {
  gram: 1,
  gr: 1,
  g: 1,
  ml: 1,
  centong: 150,
  piring: 200,
  porsi: 150,
  mangkuk: 250,
  mangko: 250,
  gelas: 250,
  cangkir: 200,
  butir: 55,
  potong: 75,
  buah: 120,
  lembar: 35,
  sendok: 15,
  sdm: 15,
  bungkus: 80,
};

const FRACTION_CHARS: Record<string, string> = {
  "½": "1/2",
  "¼": "1/4",
  "¾": "3/4",
};

/** Rewrites "1/2" and "1 1/2" as decimals so "/" can still separate foods. */
function normalizeFractions(text: string): string {
  return text
    .replace(/[½¼¾]/g, (char) => ` ${FRACTION_CHARS[char]}`)
    .replace(
      /(?:(\d+)\s+)?\b(\d+)\s*\/\s*(\d+)\b/g,
      (match, whole: string | undefined, top: string, bottom: string) => {
        const value = Number(whole ?? 0) + Number(top) / Number(bottom);
        return Number.isFinite(value)
          ? String(Math.round(value * 100) / 100)
          : match;
      }
    );
}

function inferPortionFromMatchedFood(
  matchedName: string,
  matchedCategory: string,
  count: number
): {
  grams: number;
  portionLabel: string;
} {
  const nameLower = matchedName.toLowerCase();
  const categoryLower = matchedCategory.toLowerCase();

  if (/\b(telur|egg)\b/.test(nameLower)) {
    const grams = Math.round(count * 55);
    return {
      grams,
      portionLabel: `${count} butir (${grams} g)`,
    };
  }
  if (/\b(roti|tawar|burger|sandwich|pancake|donat|bolu|biskuit)\b/.test(nameLower)) {
    const grams = Math.round(count * 50);
    return {
      grams,
      portionLabel: `${count} potong (${grams} g)`,
    };
  }
  if (/\b(tempe|tahu|perkedel|bakwan|mendoan|risol|lumpia)\b/.test(nameLower)) {
    const grams = Math.round(count * 50);
    return {
      grams,
      portionLabel: `${count} potong (${grams} g)`,
    };
  }
  if (/\b(nasi|bubur|mie|mi|bihun|kwetiau|bakso|soto|gado|ketoprak|cap cai|rawon|lontong)\b/.test(nameLower)) {
    const grams = Math.round(count * 150);
    return {
      grams,
      portionLabel: `${count} porsi (${grams} g)`,
    };
  }
  if (
    (categoryLower.includes("minum") ||
      /\b(susu|kopi|teh|jus|air kelapa|kelapa muda|yoghurt|yogurt|sirup|wedang|minuman)\b/.test(
        nameLower
      )) &&
    !/\b(keju|mentega|bubuk)\b/.test(nameLower)
  ) {
    const grams = Math.round(count * 250);
    return {
      grams,
      portionLabel: `${count} gelas (${grams} ml)`,
    };
  }
  if (/\b(ayam|daging|sapi|kambing|ikan|lele|tuna|salmon|udang|cumi|bebek|sate|rendang)\b/.test(nameLower)) {
    const grams = Math.round(count * 90);
    return {
      grams,
      portionLabel: `${count} potong (${grams} g)`,
    };
  }
  if (/\b(apel|pisang|jeruk|mangga|pepaya|pir|semangka|melon|alpukat|jambu)\b/.test(nameLower)) {
    const grams = Math.round(count * 120);
    return {
      grams,
      portionLabel: `${count} buah (${grams} g)`,
    };
  }

  const grams = Math.round(count * 100);
  return {
    grams,
    portionLabel: `${count} porsi (${grams} g)`,
  };
}

function parseQuantityAndQuery(segment: string): {
  gramsOverride?: number;
  count: number;
  portionLabelOverride?: string;
  cleanQuery: string;
} {
  let working = segment.trim();
  let count = 1;

  // Match explicit grams/ml first, e.g. "150g", "200 gr", "250 ml"
  const explicitGramMatch = working.match(
    /(\d+(?:[.,]\d+)?)\s*(gram|gr|g|ml)\b/i
  );
  if (explicitGramMatch) {
    const num = Number(explicitGramMatch[1].replace(",", "."));
    const unit = explicitGramMatch[2].toLowerCase();
    working = working.replace(explicitGramMatch[0], " ").trim();
    if (Number.isFinite(num) && num > 0) {
      return {
        gramsOverride: Math.round(num),
        count: 1,
        portionLabelOverride: `${Math.round(num)} ${unit === "ml" ? "ml" : "g"}`,
        cleanQuery: working,
      };
    }
  }

  // Match leading count + optional unit, e.g. "2 telur", "1 centong nasi", "setengah piring nasi"
  const leadingNumMatch = working.match(/^(\d+(?:[.,]\d+)?)\s+(.+)$/);
  if (leadingNumMatch) {
    const parsed = Number(leadingNumMatch[1].replace(",", "."));
    if (Number.isFinite(parsed) && parsed > 0) {
      count = parsed;
      working = leadingNumMatch[2].trim();
    }
  } else {
    const firstWord = working.split(/\s+/)[0]?.toLowerCase();
    if (firstWord && WORD_NUMBERS[firstWord] != null) {
      count = WORD_NUMBERS[firstWord];
      working = working.slice(firstWord.length).trim();
    }
  }

  // Check optional unit word right after count ("centong nasi", "butir telur", etc.)
  const firstUnitMatch = working.match(
    /^(centong|piring|porsi|mangkuk|mangko|gelas|cangkir|butir|potong|buah|lembar|sendok|sdm|bungkus)\s+(.+)$/i
  );
  if (firstUnitMatch) {
    const unit = firstUnitMatch[1].toLowerCase();
    const unitGrams = UNIT_DEFAULT_GRAMS[unit] ?? 100;
    const restQuery = firstUnitMatch[2].trim();
    const grams = Math.round(count * unitGrams);
    const suffix = unit === "gelas" || unit === "cangkir" ? "ml" : "g";
    return {
      gramsOverride: grams,
      count,
      portionLabelOverride: `${count} ${unit} (${grams} ${suffix})`,
      cleanQuery: restQuery,
    };
  }

  // Also check trailing "1 centong" or "2 potong"
  const trailingUnitMatch = working.match(
    /^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(centong|piring|porsi|mangkuk|gelas|cangkir|butir|potong|buah)\b/i
  );
  if (trailingUnitMatch) {
    const restQuery = trailingUnitMatch[1].trim();
    const qty = Number(trailingUnitMatch[2].replace(",", ".")) || 1;
    const unit = trailingUnitMatch[3].toLowerCase();
    const unitGrams = UNIT_DEFAULT_GRAMS[unit] ?? 100;
    const grams = Math.round(qty * unitGrams);
    const suffix = unit === "gelas" || unit === "cangkir" ? "ml" : "g";
    return {
      gramsOverride: grams,
      count: qty,
      portionLabelOverride: `${qty} ${unit} (${grams} ${suffix})`,
      cleanQuery: restQuery,
    };
  }

  return {
    count,
    cleanQuery: working,
  };
}

const NOT_AS_SERVED_WORDS = [
  "daun kering",
  "bubuk",
  "tepung",
  "kerupuk",
  "batang",
];

/**
 * Finds the closest TKPI row that is eaten the way it is listed. Tea leaves or
 * coffee powder scaled to a full glass would add hundreds of calories.
 */
export function findServedFood(query: string): TkpiFoodItem | undefined {
  const queryLower = query.toLowerCase();
  return searchTkpiFoods(query, "Semua", 10).find((item) => {
    const nameLower = item.name.toLowerCase();
    return NOT_AS_SERVED_WORDS.every(
      (word) => !nameLower.includes(word) || queryLower.includes(word)
    );
  });
}

/**
 * Parses free-form Indonesian meal text locally using TKPI nutrient tables
 * as a silent offline / no-API-key fallback behind the unified meal logger.
 */
export function parseNaturalFoodWithTkpiOffline(
  rawText: string
): FoodPhotoAnalysisResult {
  const cleaned = rawText.trim();
  if (!cleaned) {
    throw new Error("Tulis makanan terlebih dahulu untuk dihitung.");
  }

  // A comma between two digits is a decimal, as in "1,5 porsi".
  const segments = normalizeFractions(cleaned)
    .split(/(?:(?<!\d),|,(?!\d)|&|\/|;|\n|\+|\bdan\b|\bsama\b|\bdengan\b|\bserta\b)/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const items: AnalyzedFoodItem[] = [];
  const matchedTkpiNames: string[] = [];
  const unmatchedFoods: string[] = [];

  for (const segment of segments) {
    const parsed = parseQuantityAndQuery(segment);
    const query = parsed.cleanQuery
      .replace(/\b(yang|pakai|tanpa|gula|gorengnya|hangat|panas|es|dingin)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (!query) continue;

    // Fall back to the first word only: it names the food in Indonesian, while
    // later words such as "manis" match unrelated items.
    const best = findServedFood(query) ?? findServedFood(query.split(" ")[0]);
    if (!best) {
      unmatchedFoods.push(segment);
      continue;
    }

    const inferred = inferPortionFromMatchedFood(
      best.name,
      best.category,
      parsed.count
    );
    const grams = parsed.gramsOverride ?? inferred.grams;
    const portionLabel =
      parsed.portionLabelOverride ?? inferred.portionLabel;
    const scaled = scaleTkpiNutrients(best, grams);

    if (!matchedTkpiNames.includes(best.name)) {
      matchedTkpiNames.push(best.name);
    }

    items.push({
      name: best.name,
      portionLabel,
      estimatedGrams: scaled.grams,
      calories: scaled.calories,
      proteinG: scaled.proteinG,
      carbsG: scaled.carbsG,
      fatG: scaled.fatG,
    });
  }

  if (items.length === 0) {
    throw new Error(
      "Makanan belum cocok di data lokal. Coba tulis menu lebih umum (misal: nasi, telur dadar, ayam goreng, tempe) atau atur Gemini API Key di Pengaturan."
    );
  }

  const totalKcal = items.reduce((sum, i) => sum + i.calories, 0);
  const dishTitle =
    items.length === 1
      ? items[0].name
      : `${items[0].name} + ${items.length - 1} lainnya`;

  return {
    isFood: true,
    dishTitle,
    confidence: "medium",
    notes: `Terurai ${items.length} item (${Math.round(totalKcal)} kkal) dari basis data gizi lokal.`,
    matchedTkpiNames,
    unmatchedFoods,
    items,
  };
}
