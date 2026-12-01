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

const ALL_TKPI_FOODS: readonly TkpiFoodItem[] = tkpiRaw as TkpiFoodItem[];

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

/**
 * Searches the offline TKPI dataset by multi-word query and optional category.
 * Scores exact prefix/word-start matches above mid-string matches.
 */
export function searchTkpiFoods(
  query: string,
  category?: string | null,
  limit = 40
): TkpiFoodItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);

  const filteredByCategory =
    category && category !== "Semua"
      ? ALL_TKPI_FOODS.filter((item) => item.category === category)
      : ALL_TKPI_FOODS;

  if (tokens.length === 0) {
    return filteredByCategory.slice(0, limit);
  }

  const scored: { item: TkpiFoodItem; score: number }[] = [];

  for (const item of filteredByCategory) {
    const nameLower = item.name.toLowerCase();
    let matchesAll = true;
    let score = 0;

    for (const token of tokens) {
      const idx = nameLower.indexOf(token);
      if (idx === -1) {
        matchesAll = false;
        break;
      }
      if (idx === 0) {
        score += 3;
      } else if (
        nameLower[idx - 1] === " " ||
        nameLower[idx - 1] === "," ||
        nameLower[idx - 1] === "("
      ) {
        score += 2;
      } else {
        score += 1;
      }
    }

    if (matchesAll) {
      scored.push({ item, score });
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
