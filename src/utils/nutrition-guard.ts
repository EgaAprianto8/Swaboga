import type { AnalyzedFoodItem } from "../services/food-photo-analyzer";
import { parsePortion } from "./analyzed-portion";

export interface NutritionPer100g {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

const MAX_KCAL_PER_100G = 900;
const MAX_KCAL_PER_ITEM = 6_000;
/** Labels and food tables round their figures, so small gaps are normal. */
const MAX_MACRO_SUM_G = 105;
const KCAL_TOLERANCE_RATIO = 0.25;
const MIN_KCAL_TOLERANCE = 20;

/** Alcohol has calories that do not come from protein, carbs, or fat. */
const ALCOHOL_REGEX = /\b(bir|beer|wine|arak|tuak|soju|sake|whisky|vodka|ciu)\b/i;
const CALORIE_FREE_REGEX =
  /\b(air|teh|kopi|es batu|infused|zero|diet|tanpa gula|tawar)\b/i;

/** Usual weight in grams of one unit, for foods as eaten in Indonesia. */
const GRAMS_PER_UNIT: readonly [RegExp, number, number][] = [
  [/^(centong|entong)/i, 50, 250],
  [/^(sdm|sendok makan)/i, 4, 40],
  [/^(sdt|sendok teh)/i, 1, 15],
  [/^butir/i, 3, 90],
  [/^(potong|iris|lembar)/i, 3, 350],
  [/^tusuk/i, 8, 120],
  [/^(gelas|cangkir)/i, 80, 600],
  [/^(mangkuk|mangkok)/i, 80, 900],
  [/^(piring|porsi)/i, 30, 900],
];

function kcalFromMacros(food: NutritionPer100g): number {
  return food.proteinG * 4 + food.carbsG * 4 + food.fatG * 9;
}

/** Explains why figures per 100 g cannot be right, or returns null. */
export function findNutritionIssue(
  name: string,
  food: NutritionPer100g
): string | null {
  if (food.kcal > MAX_KCAL_PER_100G) {
    return "kalori per 100 g tidak mungkin lebih dari 900 kkal";
  }
  if (food.proteinG + food.carbsG + food.fatG > MAX_MACRO_SUM_G) {
    return "jumlah protein, karbohidrat, dan lemak melebihi 100 g";
  }
  if (ALCOHOL_REGEX.test(name)) return null;
  const expected = kcalFromMacros(food);
  if (food.kcal === 0 && expected === 0) {
    return CALORIE_FREE_REGEX.test(name)
      ? null
      : "kalori dan makro tidak boleh nol";
  }
  const tolerance = Math.max(
    MIN_KCAL_TOLERANCE,
    KCAL_TOLERANCE_RATIO * Math.max(food.kcal, expected)
  );
  return Math.abs(food.kcal - expected) > tolerance
    ? `kalori ${Math.round(food.kcal)} kkal tidak cocok dengan makronya, yang setara ${Math.round(expected)} kkal`
    : null;
}

/** Makes impossible figures consistent by deriving calories from the macros. */
export function repairNutrition(food: NutritionPer100g): NutritionPer100g {
  const sum = food.proteinG + food.carbsG + food.fatG;
  const factor = sum > 100 ? 100 / sum : 1;
  const macros = {
    kcal: 0,
    proteinG: food.proteinG * factor,
    carbsG: food.carbsG * factor,
    fatG: food.fatG * factor,
  };
  const kcal = sum > 0 ? kcalFromMacros(macros) : food.kcal;
  return { ...macros, kcal: Math.min(MAX_KCAL_PER_100G, kcal) };
}

/** False when a weight does not fit its unit, such as 1 centong of 900 g. */
export function isPortionPlausible(label: string, grams: number): boolean {
  if (grams <= 0) return false;
  const portion = parsePortion(label);
  if (!portion) return true;
  const range = GRAMS_PER_UNIT.find(([unit]) => unit.test(portion.unit));
  if (!range) return true;
  const each = grams / portion.quantity;
  return each >= range[1] && each <= range[2];
}

export function applyNutrition(
  food: { name: string; portionLabel: string; estimatedGrams: number },
  per100g: NutritionPer100g
): AnalyzedFoodItem {
  const factor = food.estimatedGrams / 100;
  const round1 = (value: number) => Math.round(value * factor * 10) / 10;
  return {
    name: food.name,
    portionLabel: food.portionLabel,
    estimatedGrams: food.estimatedGrams,
    calories: Math.round(Math.min(MAX_KCAL_PER_ITEM, per100g.kcal * factor)),
    proteinG: round1(per100g.proteinG),
    carbsG: round1(per100g.carbsG),
    fatG: round1(per100g.fatG),
  };
}

export function toPer100g(item: AnalyzedFoodItem): NutritionPer100g {
  const factor = 100 / item.estimatedGrams;
  return {
    kcal: item.calories * factor,
    proteinG: item.proteinG * factor,
    carbsG: item.carbsG * factor,
    fatG: item.fatG * factor,
  };
}

/** Explains why the figures of an analysed food cannot be right, or returns null. */
export function findItemIssue(item: AnalyzedFoodItem): string | null {
  // Rounding distorts the figures per 100 g of very small portions.
  if (item.estimatedGrams < 10) return null;
  return findNutritionIssue(item.name, toPer100g(item));
}

/** Repairs and marks an analysed food whose figures cannot be right. */
export function guardAnalyzedItem(item: AnalyzedFoodItem): AnalyzedFoodItem {
  if (!findItemIssue(item)) return item;
  return {
    ...applyNutrition(item, repairNutrition(toPer100g(item))),
    check: "nutrition",
  };
}
