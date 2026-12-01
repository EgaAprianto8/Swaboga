import type { FoodLog, MealType, QuickFoodCandidate } from "../types/nutrition";

export interface MyFoodsSummary {
  recent: QuickFoodCandidate[];
  frequent: QuickFoodCandidate[];
}

function buildFoodKey(foodName: string, portionLabel: string): string {
  return `${foodName.trim().toLowerCase()}::${portionLabel.trim().toLowerCase()}`;
}

/**
 * Aggregates unique recent and most frequently logged food entries from user
 * history (inspired by CalorieIQ "My Foods" one-tap re-log).
 */
export function computeMyFoods(
  logs: readonly FoodLog[],
  limit = 5
): MyFoodsSummary {
  if (logs.length === 0 || limit <= 0) {
    return { recent: [], frequent: [] };
  }

  const ordered = logs
    .slice()
    .sort(
      (a, b) =>
        b.createdAt.localeCompare(a.createdAt) || b.id - a.id
    );

  const byKey = new Map<string, QuickFoodCandidate>();

  for (const log of ordered) {
    const key = buildFoodKey(log.foodName, log.portionLabel);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        foodName: log.foodName,
        portionLabel: log.portionLabel,
        calories: log.calories,
        proteinG: log.proteinG,
        carbsG: log.carbsG,
        fatG: log.fatG,
        source: log.source,
        useCount: 1,
        lastUsedAt: log.createdAt,
      });
    } else {
      existing.useCount += 1;
    }
  }

  const entries = Array.from(byKey.values());
  const recent = entries.slice(0, limit);
  const frequent = entries
    .slice()
    .sort(
      (a, b) =>
        b.useCount - a.useCount || b.lastUsedAt.localeCompare(a.lastUsedAt)
    )
    .slice(0, limit);

  return { recent, frequent };
}

/** Suggests a natural meal slot based on current local hour for one-tap logs. */
export function inferDefaultMealType(now = new Date()): MealType {
  const hour = now.getHours();
  if (hour < 10) return "breakfast";
  if (hour < 15) return "lunch";
  if (hour < 18) return "snack";
  return "dinner";
}

/**
 * Resolves an optional route query `meal` parameter, falling back dynamically
 * to the user's current local time when no explicit slot was selected.
 */
export function parseMealParamOrDefault(
  value: string | string[] | undefined,
  now?: Date
): MealType {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (
    candidate === "breakfast" ||
    candidate === "lunch" ||
    candidate === "dinner" ||
    candidate === "snack"
  ) {
    return candidate;
  }
  return inferDefaultMealType(now);
}

const MEAL_CYCLE_ORDER: readonly MealType[] = [
  "breakfast",
  "lunch",
  "dinner",
  "snack",
];

/** Steps one slot left (-1) or right (+1) across the daily meal cycle. */
export function stepMealType(current: MealType, direction: -1 | 1): MealType {
  const idx = MEAL_CYCLE_ORDER.indexOf(current);
  const safeIdx = idx >= 0 ? idx : 0;
  const nextIdx =
    (safeIdx + direction + MEAL_CYCLE_ORDER.length) % MEAL_CYCLE_ORDER.length;
  return MEAL_CYCLE_ORDER[nextIdx];
}
