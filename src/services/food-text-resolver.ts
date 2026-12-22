import type { FoodSource } from "../types/nutrition";
import {
  MAX_FOOD_TEXT_LENGTH,
  validateFoodTextInput,
} from "../utils/ai-guard";
import { getStoredGeminiApiKey } from "./api-key-storage";
import {
  analyzeFoodText,
  FoodInputGuardError,
  type FoodPhotoAnalysisResult,
} from "./food-photo-analyzer";
import { parseNaturalFoodWithTkpiOffline } from "./offline-food-parser";

export interface ResolvedFoodTextResult {
  analysis: FoodPhotoAnalysisResult;
  source: FoodSource;
  sanitizedQuery: string;
}

/**
 * Resolves free-form Indonesian/English meal text into structured nutrition items
 * using Gemini Text AI when an API key is configured, automatically falling back
 * to the offline curated TKPI parser on missing keys or transient API failures.
 */
export async function resolveFoodTextToNutrition(params: {
  rawText: string;
  apiKey?: string | null;
}): Promise<ResolvedFoodTextResult> {
  const validation = validateFoodTextInput(
    params.rawText,
    MAX_FOOD_TEXT_LENGTH
  );
  if (!validation.ok) {
    throw new FoodInputGuardError(validation.message);
  }

  const sanitizedQuery = validation.sanitized;
  const activeKey =
    params.apiKey !== undefined
      ? params.apiKey
      : await getStoredGeminiApiKey();

  if (activeKey && activeKey.trim()) {
    try {
      const result = await analyzeFoodText({
        apiKey: activeKey.trim(),
        queryText: sanitizedQuery,
      });
      if (!result.isFood || result.items.length === 0) {
        throw new FoodInputGuardError(
          "Teks tersebut tidak terdeteksi sebagai makanan atau minuman yang valid untuk dicatat."
        );
      }
      return {
        analysis: result,
        source: "ai_text",
        sanitizedQuery,
      };
    } catch (aiErr) {
      if (aiErr instanceof FoodInputGuardError) {
        throw aiErr;
      }
      // Fall back to offline curated TKPI parser on network/capacity failures.
    }
  }

  const offlineResult = parseNaturalFoodWithTkpiOffline(sanitizedQuery);
  return {
    analysis: offlineResult,
    source: "tkpi",
    sanitizedQuery,
  };
}
