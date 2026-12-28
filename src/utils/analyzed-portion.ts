import type { AnalyzedFoodItem } from "../services/food-photo-analyzer";
import { formatNumber } from "./number";

/** An analysed food whose portion the user can still change. */
export interface AdjustableFood {
  /** Figures as analysed, or as last typed by the user. */
  base: AnalyzedFoodItem;
  scale: number;
  portionLabel: string;
}

const MAX_GRAMS = 5_000;
const MAX_QUANTITY = 20;
const FRACTIONS: Record<string, number> = { "¼": 0.25, "½": 0.5, "¾": 0.75 };

interface Portion {
  quantity: number;
  unit: string;
}

/** Splits "1½ centong (225 g)" into 1.5 and "centong". Null when it is not one amount. */
export function parsePortion(label: string): Portion | null {
  const text = label.replace(/\s*\([^)]*\)\s*$/, "").trim();
  const match =
    /^(\d+(?:[.,]\d+)?)?\s*([¼½¾]|\d+\/\d+)?\s*([a-z][^\d+]*)$/i.exec(text);
  if (!match || (!match[1] && !match[2])) return null;
  let quantity = match[1] ? Number(match[1].replace(",", ".")) : 0;
  if (match[2]) {
    // "11/2" is ambiguous, so digits directly before a slash count as one number.
    const slash = /^(\d+)\s*\/\s*(\d+)/.exec(text);
    if (slash) {
      quantity = Number(slash[1]) / Number(slash[2]);
    } else if (match[2] in FRACTIONS) {
      quantity += FRACTIONS[match[2]];
    } else {
      const [top, bottom] = match[2].split("/").map(Number);
      quantity += top / bottom;
    }
  }
  return Number.isFinite(quantity) && quantity > 0
    ? { quantity, unit: match[3].trim() }
    : null;
}

export function formatQuantity(quantity: number): string {
  const whole = Math.floor(quantity);
  const mark = Object.keys(FRACTIONS).find(
    (key) => Math.abs(quantity - whole - FRACTIONS[key]) < 0.001
  );
  return mark ? `${whole || ""}${mark}` : formatNumber(quantity, 1);
}

function isWeightUnit(unit: string): boolean {
  return /^(g|gr|gram|ml)$/i.test(unit);
}

function stepFor({ quantity, unit }: Portion): number {
  if (!isWeightUnit(unit)) return 0.5;
  return quantity > 100 ? 25 : 10;
}

function currentPortion(food: AdjustableFood): Portion {
  const grams = food.base.estimatedGrams * food.scale;
  return (
    parsePortion(food.portionLabel) ??
    (grams > 0
      ? { quantity: Math.round(grams), unit: "g" }
      : { quantity: food.scale, unit: "porsi" })
  );
}

export function toAdjustable(item: AnalyzedFoodItem): AdjustableFood {
  return { base: item, scale: 1, portionLabel: item.portionLabel };
}

/** Adds or removes one step: half a centong or potong, or 10 to 25 grams. */
export function stepPortion(
  food: AdjustableFood,
  direction: 1 | -1
): AdjustableFood {
  const { quantity, unit } = currentPortion(food);
  const step = stepFor({ quantity, unit });
  const max = isWeightUnit(unit) ? MAX_GRAMS : MAX_QUANTITY;
  const next = Math.min(max, quantity + direction * step);
  if (next <= 0) return food;
  return {
    ...food,
    scale: (food.scale * next) / quantity,
    portionLabel: `${formatQuantity(next)} ${unit}`,
  };
}

export function canStepDown(food: AdjustableFood): boolean {
  const portion = currentPortion(food);
  return portion.quantity > stepFor(portion);
}

/** Swaps the food for another one the photo could show and keeps the weight. */
export function chooseFood(
  food: AdjustableFood,
  choice: AnalyzedFoodItem
): AdjustableFood {
  const grams = food.base.estimatedGrams * food.scale;
  return {
    base: choice,
    scale: choice.estimatedGrams > 0 ? grams / choice.estimatedGrams : 1,
    portionLabel: food.portionLabel,
  };
}

/** Whether the user has set the portion. */
export function isAdjusted({ base, scale, portionLabel }: AdjustableFood): boolean {
  return scale !== 1 || portionLabel !== base.portionLabel;
}

/** Sets the weight and scales the nutrition to match. */
export function setWeight(food: AdjustableFood, grams: number): AdjustableFood {
  const next = Math.round(Math.min(MAX_GRAMS, Math.max(1, grams)));
  if (food.base.estimatedGrams <= 0) {
    return {
      base: { ...food.base, estimatedGrams: next },
      scale: 1,
      portionLabel: `${next} g`,
    };
  }
  return {
    ...food,
    scale: next / food.base.estimatedGrams,
    portionLabel: `${next} g`,
  };
}

/** Replaces one figure and keeps the portion. */
export function setNutrient(
  food: AdjustableFood,
  field: "calories" | "proteinG" | "carbsG" | "fatG",
  value: number
): AdjustableFood {
  return {
    base: { ...toItem(food), [field]: value },
    scale: 1,
    portionLabel: food.portionLabel,
  };
}

/** The food as it will be saved, with the whole-plate factor applied. */
export function toItem(food: AdjustableFood, plateFactor = 1): AnalyzedFoodItem {
  const factor = food.scale * plateFactor;
  const round1 = (value: number) => Math.round(value * factor * 10) / 10;
  return {
    name: food.base.name,
    portionLabel: scaleLabel(food.portionLabel, plateFactor),
    estimatedGrams: Math.round(food.base.estimatedGrams * factor),
    calories: Math.round(food.base.calories * factor),
    proteinG: round1(food.base.proteinG),
    carbsG: round1(food.base.carbsG),
    fatG: round1(food.base.fatG),
  };
}

/** Multiplies the amount in a portion label, so ½ of "30 g" reads "15 g". */
export function scaleLabel(label: string, factor: number): string {
  if (factor === 1) return label;
  const portion = parsePortion(label);
  return portion
    ? `${formatQuantity(portion.quantity * factor)} ${portion.unit}`
    : `${formatQuantity(factor)} × ${label}`;
}
