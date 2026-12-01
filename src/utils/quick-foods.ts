import type { QuickFoodCandidate } from "../types/nutrition";

export const CUSTOM_QUICK_FOODS_STORAGE_KEY = "swaboga_custom_quick_foods_v1";

export interface CustomQuickFoodItem {
  id: string;
  name: string;
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  createdAt: string;
}

export interface NewCustomQuickFoodInput {
  name: string;
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

function buildQuickFoodSignature(name: string, portionLabel: string): string {
  return `${name.trim().toLowerCase()}::${portionLabel.trim().toLowerCase()}`;
}

/** Safely parses persisted user-defined quick food items. */
export function parseCustomQuickFoods(
  raw: string | null | undefined
): CustomQuickFoodItem[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const results: CustomQuickFoodItem[] = [];
    const seen = new Set<string>();

    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Partial<CustomQuickFoodItem>;
      const name = typeof obj.name === "string" ? obj.name.trim() : "";
      const portionLabel =
        typeof obj.portionLabel === "string" && obj.portionLabel.trim()
          ? obj.portionLabel.trim()
          : "1 porsi";
      const calories = Number(obj.calories);
      if (!name || !Number.isFinite(calories) || calories <= 0) continue;

      const sig = buildQuickFoodSignature(name, portionLabel);
      if (seen.has(sig)) continue;
      seen.add(sig);

      results.push({
        id:
          typeof obj.id === "string" && obj.id.trim()
            ? obj.id.trim()
            : `qf-${sig}`,
        name,
        portionLabel,
        calories: Math.round(calories),
        proteinG:
          Math.round(Math.max(0, Number(obj.proteinG) || 0) * 10) / 10,
        carbsG: Math.round(Math.max(0, Number(obj.carbsG) || 0) * 10) / 10,
        fatG: Math.round(Math.max(0, Number(obj.fatG) || 0) * 10) / 10,
        createdAt:
          typeof obj.createdAt === "string"
            ? obj.createdAt
            : new Date().toISOString(),
      });
    }

    return results;
  } catch {
    return [];
  }
}

/** Inserts or updates a user-saved quick food item without duplicating identical name+portion pairs. */
export function upsertCustomQuickFood(
  existing: readonly CustomQuickFoodItem[],
  input: NewCustomQuickFoodInput
): CustomQuickFoodItem[] {
  const cleanName = input.name.trim();
  const cleanPortion = input.portionLabel.trim() || "1 porsi";
  if (!cleanName || !Number.isFinite(input.calories) || input.calories <= 0) {
    return existing.slice();
  }

  const sig = buildQuickFoodSignature(cleanName, cleanPortion);
  const now = new Date().toISOString();
  const entry: CustomQuickFoodItem = {
    id: `qf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    portionLabel: cleanPortion,
    calories: Math.round(input.calories),
    proteinG: Math.round(Math.max(0, input.proteinG) * 10) / 10,
    carbsG: Math.round(Math.max(0, input.carbsG) * 10) / 10,
    fatG: Math.round(Math.max(0, input.fatG) * 10) / 10,
    createdAt: now,
  };

  const filtered = existing.filter(
    (item) => buildQuickFoodSignature(item.name, item.portionLabel) !== sig
  );
  return [entry, ...filtered];
}

/** Removes a quick food entry by ID cleanly. */
export function removeCustomQuickFoodItem(
  existing: readonly CustomQuickFoodItem[],
  id: string
): CustomQuickFoodItem[] {
  return existing.filter((item) => item.id !== id);
}

/**
 * Surfaces background history candidates (recent + frequent logs) not yet pinned
 * into user's custom Pilihan Cepat so they can promote favorites in one tap.
 */
export function pickQuickFoodHistorySuggestions(
  recentFoods: readonly QuickFoodCandidate[],
  frequentFoods: readonly QuickFoodCandidate[],
  existingCustom: readonly CustomQuickFoodItem[],
  limit = 6
): QuickFoodCandidate[] {
  const pinned = new Set(
    existingCustom.map((item) =>
      buildQuickFoodSignature(item.name, item.portionLabel)
    )
  );
  const combined: QuickFoodCandidate[] = [];
  const seen = new Set<string>();

  for (const candidate of [...frequentFoods, ...recentFoods]) {
    const sig = buildQuickFoodSignature(
      candidate.foodName,
      candidate.portionLabel
    );
    if (pinned.has(sig) || seen.has(sig)) continue;
    seen.add(sig);
    combined.push(candidate);
    if (combined.length >= limit) break;
  }

  return combined;
}
