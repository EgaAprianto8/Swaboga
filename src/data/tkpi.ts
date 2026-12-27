import tkpiRaw from "./tkpi-foods.json";

export interface TkpiFoodItem {
  id: string;
  name: string;
  category: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface ScaledTkpiNutrients {
  grams: number;
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/**
 * Excludes clinical/infant formulas (e.g. ASI / baby acid milk) and unusual
 * raw/exotic wildlife entries unsuitable for a daily Indonesian calorie picker.
 */
const EXCLUDED_TKPI_IDS: ReadonlySet<string> = new Set([
  "tkpi_0366", // Tempe bongkrek
  "tkpi_0369", // Tempe kacang babi
  "tkpi_0743", // Ayam, dideh/darah
  "tkpi_0759", // Kuda, daging
  "tkpi_0765", // Sapi, dideh/darah
  "tkpi_0769", // Sapi, otak
  "tkpi_0771", // Ulat sagu segar
  "tkpi_0775", // Buaya, daging dendeng
  "tkpi_0779", // Menjangan, daging dendeng
  "tkpi_0781", // Rusa, daging dendeng
  "tkpi_0791", // Ulat sagu panggang
  "tkpi_0806", // Babi hutan masak rica
  "tkpi_0814", // Coto mangkasara kuda
  "tkpi_0823", // Kalio otak
  "tkpi_0825", // Lawar penyu
  "tkpi_0830", // Paniki masak santan
  "tkpi_0834", // RW anjing
  "tkpi_0835", // Sate penyu
  "tkpi_0837", // Penyu serapah
  "tkpi_0858", // Tikus rica
  "tkpi_0931", // Keong segar
  "tkpi_0934", // Kodok segar
  "tkpi_0935", // Kura-kura segar
  "tkpi_0944", // Bekicot dendeng
  "tkpi_1046", // Telur burung maleo
  "tkpi_1047", // Telur penyu
  "tkpi_1057", // Susu ibu - ASI
  "tkpi_1060", // Susu kuda segar
  "tkpi_1066", // Susu asam untuk bayi
]);

/**
 * Curated everyday Indonesian foods ranked highest so opening TKPI shows
 * familiar meals & staples instead of raw uncooked laboratory rows.
 */
const EVERYDAY_TKPI_PRIORITY_ORDER: readonly string[] = [
  "tkpi_0022", // Nasi
  "tkpi_0026", // Nasi beras merah
  "tkpi_1049", // Telur ayam, dadar, masakan
  "tkpi_1039", // Telur ayam ras, segar
  "tkpi_1038", // Telur ayam kampung, segar
  "tkpi_0796", // Ayam goreng kentucky, dada
  "tkpi_0797", // Ayam goreng Kentucky, paha
  "tkpi_0795", // Ayam goreng kalasan, paha
  "tkpi_0742", // Ayam, daging, segar
  "tkpi_0372", // Tempe kedelai murni, goreng
  "tkpi_0379", // Tempe pasar goreng
  "tkpi_0373", // Tempe kedelai murni, mentah
  "tkpi_0358", // Tahu goreng
  "tkpi_0357", // Tahu, mentah
  "tkpi_0359", // Tahu telur
  "tkpi_0106", // Mie ayam
  "tkpi_0107", // Mie bakso
  "tkpi_0113", // Nasi rames
  "tkpi_0579", // Gado-gado
  "tkpi_0081", // Ketoprak
  "tkpi_0833", // Rendang sapi, masakan
  "tkpi_0832", // Rawon, masakan
  "tkpi_0847", // Soto betawi, masakan
  "tkpi_0849", // Soto kudus, masakan
  "tkpi_0601", // Sayur sop
  "tkpi_0595", // Sayur asem
  "tkpi_0578", // Cap cai, sayur
  "tkpi_0550", // Bayam, rebus
  "tkpi_0390", // Bayam, segar
  "tkpi_0562", // Kangkung, rebus
  "tkpi_0482", // Kangkung, segar
  "tkpi_0045", // Roti putih
  "tkpi_0052", // Bakwan
  "tkpi_0117", // Pastel
  "tkpi_0683", // Pisang ambon, segar
  "tkpi_0613", // Apel, segar
  "tkpi_0612", // Apel malang, segar
  "tkpi_0682", // Pepaya, segar
  "tkpi_0648", // Jeruk manis, segar
  "tkpi_0714", // Semangka, segar
  "tkpi_0667", // Mangga harumanis, segar
  "tkpi_1061", // Susu sapi, segar
  "tkpi_1067", // Susu bubuk
  "tkpi_1072", // Yoghurt, segar
  "tkpi_1064", // Keju
  "tkpi_0909", // Ikan oci, kembung, segar
  "tkpi_0929", // Ikan tongkol, segar
  "tkpi_0866", // Ikan bandeng, segar
  "tkpi_0963", // Ikan mujahir goreng
  "tkpi_0763", // Sapi, daging, lemak sedang, segar
  "tkpi_0762", // Sapi, daging, kurus, segar
  "tkpi_1146", // Kelapa muda, air, segar
  "tkpi_1099", // Kopi bubuk instant
  "tkpi_1087", // Margarin
];

const PRIORITY_BONUS_BY_ID = new Map<string, number>(
  EVERYDAY_TKPI_PRIORITY_ORDER.map((id, idx) => [
    id,
    (EVERYDAY_TKPI_PRIORITY_ORDER.length - idx) * 20 + 100,
  ])
);

const ALL_TKPI_FOODS: readonly TkpiFoodItem[] = (
  tkpiRaw as TkpiFoodItem[]
).filter((item) => !EXCLUDED_TKPI_IDS.has(item.id));

const TKPI_BY_ID: ReadonlyMap<string, TkpiFoodItem> = new Map(
  ALL_TKPI_FOODS.map((item) => [item.id, item])
);

export function getTkpiFoodById(id: string): TkpiFoodItem | undefined {
  return TKPI_BY_ID.get(id);
}

const CATEGORY_LIST: readonly string[] = (() => {
  const unique = new Set<string>();
  for (const item of ALL_TKPI_FOODS) {
    if (item.category) {
      unique.add(item.category);
    }
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b, "id"));
})();

export function getTkpiCount(): number {
  return ALL_TKPI_FOODS.length;
}

export function getTkpiCategories(): readonly string[] {
  return CATEGORY_LIST;
}

const TKPI_QUERY_ALIASES: Record<string, string> = {
  "nasi putih": "nasi",
  "telur ceplok": "telur ayam",
  "telur mata sapi": "telur ayam",
  "telur rebus": "telur ayam",
  "dada ayam": "ayam",
  "paha ayam": "ayam",
  "teh manis": "teh",
  "es teh": "teh",
  "kopi hitam": "kopi",
  "susu putih": "susu sapi",
  "susu uht": "susu sapi",
};

const RAW_OR_INDUSTRIAL_REGEX = /\b(mentah|tepung|serbuk|ampas|kering|dedak)\b/;
const READY_DISH_REGEX = /\b(goreng|bakar|rebus|kukus|masakan|dadar|soto|bakso|rendang|gado|sop|asem|cap cai|ketoprak|pempek)\b/;

function isWordBoundaryChar(ch: string | undefined): boolean {
  return !ch || !/[a-z0-9]/i.test(ch);
}

function scoreBaseRelevance(
  item: TkpiFoodItem,
  queryHasRawIntent: boolean
): number {
  const lower = item.name.toLowerCase();
  let score = PRIORITY_BONUS_BY_ID.get(item.id) ?? 0;

  if (READY_DISH_REGEX.test(lower)) {
    score += 12;
  }
  if (!queryHasRawIntent && RAW_OR_INDUSTRIAL_REGEX.test(lower)) {
    score -= 10;
  }
  if (item.category === "Bumbu") {
    score -= 14;
  }
  return score;
}

/**
 * Searches the offline TKPI dataset by multi-word query and optional category.
 * Ranks everyday Indonesian staples at the top when browsing, and prioritizes
 * whole-word & prefix matches when searching so "ayam" never loses to "bayam".
 */
export function searchTkpiFoods(
  query: string,
  category?: string | null,
  limit = 40
): TkpiFoodItem[] {
  const rawQuery = query.trim().toLowerCase();
  const normalizedQuery = TKPI_QUERY_ALIASES[rawQuery] ?? rawQuery;
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const queryHasRawIntent = RAW_OR_INDUSTRIAL_REGEX.test(rawQuery);

  const filteredByCategory =
    category && category !== "Semua"
      ? ALL_TKPI_FOODS.filter((item) => item.category === category)
      : ALL_TKPI_FOODS;

  if (tokens.length === 0) {
    return filteredByCategory
      .slice()
      .sort(
        (a, b) =>
          scoreBaseRelevance(b, false) - scoreBaseRelevance(a, false) ||
          a.name.localeCompare(b.name, "id")
      )
      .slice(0, limit);
  }

  const scored: { item: TkpiFoodItem; score: number }[] = [];

  for (const item of filteredByCategory) {
    const nameLower = item.name.toLowerCase();
    let matchesAll = true;
    let tokenScore = 0;

    for (const token of tokens) {
      let bestMatch = 0;
      let searchFrom = 0;

      while (searchFrom < nameLower.length) {
        const idx = nameLower.indexOf(token, searchFrom);
        if (idx === -1) break;

        const prevBoundary = isWordBoundaryChar(nameLower[idx - 1]);
        const nextBoundary = isWordBoundaryChar(nameLower[idx + token.length]);

        if (idx === 0 && nextBoundary) {
          bestMatch = Math.max(bestMatch, 80);
        } else if (idx === 0) {
          bestMatch = Math.max(bestMatch, 60);
        } else if (prevBoundary && nextBoundary) {
          bestMatch = Math.max(bestMatch, 48);
        } else if (prevBoundary) {
          bestMatch = Math.max(bestMatch, 30);
        } else {
          bestMatch = Math.max(bestMatch, 4);
        }

        searchFrom = idx + 1;
      }

      if (bestMatch === 0) {
        matchesAll = false;
        break;
      }
      tokenScore += bestMatch;
    }

    if (matchesAll) {
      const totalScore =
        tokenScore * 1000 + scoreBaseRelevance(item, queryHasRawIntent);
      scored.push({ item, score: totalScore });
    }
  }

  scored.sort(
    (a, b) =>
      b.score - a.score || a.item.name.localeCompare(b.item.name, "id")
  );

  return scored.slice(0, limit).map((entry) => entry.item);
}

/** Scales per-100g TKPI nutrition values to a target weight in grams. */
export function scaleTkpiNutrients(
  food: TkpiFoodItem,
  grams: number
): ScaledTkpiNutrients {
  const safeGrams = Math.max(1, Math.min(5000, grams));
  const factor = safeGrams / 100;
  const round1 = (val: number) => Math.round(val * 10) / 10;

  return {
    grams: safeGrams,
    portionLabel: `${Math.round(safeGrams)} g`,
    calories: Math.round(food.kcal * factor),
    proteinG: round1(food.protein * factor),
    carbsG: round1(food.carbs * factor),
    fatG: round1(food.fat * factor),
  };
}
