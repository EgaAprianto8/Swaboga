import { useState } from "react";

import { useSwaboga } from "@/hooks/use-swaboga-store";
import type {
  AnalyzedFoodItem,
  FoodPhotoAnalysisResult,
} from "@/services/food-photo-analyzer";
import type { FoodSource, MealType } from "@/types/nutrition";
import {
  type AdjustableFood,
  chooseFood,
  isAdjusted,
  toAdjustable,
  toItem,
} from "@/utils/analyzed-portion";

export interface ReviewEntry {
  key: number;
  food: AdjustableFood;
  source: FoodSource;
  /** Foods this item could be, when the photo leaves room for doubt. */
  options?: readonly AnalyzedFoodItem[];
}

let nextKey = 0;

function toEntries(
  items: readonly AnalyzedFoodItem[],
  source: FoodSource
): ReviewEntry[] {
  return items.map((item) => ({
    key: nextKey++,
    food: toAdjustable(item),
    source,
    options: item.alternatives && [item, ...item.alternatives],
  }));
}

/** Foods from a photo or a text while the user checks them before saving. */
export function useAnalysisReview() {
  const { selectedDate, addFoodLog } = useSwaboga();
  const [analysis, setAnalysis] = useState<FoodPhotoAnalysisResult | null>(
    null
  );
  const [entries, setEntries] = useState<ReviewEntry[]>([]);
  const [plateFactor, setPlateFactor] = useState(1);

  const items = entries.map((entry) => toItem(entry.food, plateFactor));
  const sum = (key: "calories" | "proteinG" | "carbsG" | "fatG") =>
    items.reduce((total, item) => total + item[key], 0);

  return {
    analysis,
    entries,
    items,
    plateFactor,
    setPlateFactor,
    totals: {
      calories: sum("calories"),
      proteinG: sum("proteinG"),
      carbsG: sum("carbsG"),
      fatG: sum("fatG"),
    },
    load: (result: FoodPhotoAnalysisResult, source: FoodSource) => {
      setAnalysis(result);
      setEntries(toEntries(result.items, source));
      setPlateFactor(1);
    },
    clear: () => {
      setAnalysis(null);
      setEntries([]);
      setPlateFactor(1);
    },
    update: (key: number, change: (food: AdjustableFood) => AdjustableFood) =>
      setEntries((prev) =>
        prev.map((entry) =>
          entry.key === key ? { ...entry, food: change(entry.food) } : entry
        )
      ),
    remove: (key: number) =>
      setEntries((prev) => prev.filter((entry) => entry.key !== key)),
    replace: (
      key: number,
      replacements: readonly AnalyzedFoodItem[],
      source: FoodSource,
      keepsPortion: boolean
    ) =>
      setEntries((prev) =>
        prev.flatMap((entry) => {
          if (entry.key !== key) return [entry];
          const next = toEntries(replacements, source);
          // A portion the user has set says more than a new estimate.
          return keepsPortion && next.length === 1 && isAdjusted(entry.food)
            ? [{ ...next[0], food: chooseFood(entry.food, next[0].food.base) }]
            : next;
        })
      ),
    append: (additions: readonly AnalyzedFoodItem[], source: FoodSource) =>
      setEntries((prev) => [...prev, ...toEntries(additions, source)]),
    save: async (mealType: MealType) => {
      for (const [index, item] of items.entries()) {
        await addFoodLog({
          dateKey: selectedDate,
          mealType,
          foodName: item.name,
          portionLabel: item.portionLabel,
          calories: item.calories,
          proteinG: item.proteinG,
          carbsG: item.carbsG,
          fatG: item.fatG,
          source: entries[index].source,
          notes: analysis?.notes || undefined,
        });
      }
    },
  };
}

export type AnalysisReview = ReturnType<typeof useAnalysisReview>;
