import type { BarcodeProduct } from "@/types/nutrition";

export interface BarcodeProductDraft {
  name: string;
  portionLabel: string;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
}

export type BarcodeDraftResult =
  | { ok: true; product: BarcodeProduct }
  | { ok: false; message: string };

/** UPC-A scans arrive with or without a leading zero, so both share one key. */
export function toBarcodeKey(barcode: string): string {
  return barcode.replace(/^0+/, "").padStart(13, "0");
}

export function parseNutrientText(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
}

export function buildProductFromDraft(
  barcode: string,
  draft: BarcodeProductDraft
): BarcodeDraftResult {
  const name = draft.name.trim();
  if (!name) {
    return { ok: false, message: "Isi nama produk." };
  }

  const calories = parseNutrientText(draft.calories);
  if (calories === null || calories > 5000) {
    return { ok: false, message: "Isi kalori antara 0 dan 5000 kkal." };
  }

  const proteinG = parseNutrientText(draft.proteinG);
  const carbsG = parseNutrientText(draft.carbsG);
  const fatG = parseNutrientText(draft.fatG);
  if (proteinG === null || carbsG === null || fatG === null) {
    return {
      ok: false,
      message: "Isi protein, karbo, dan lemak. Tulis 0 jika memang nol.",
    };
  }
  if (Math.max(proteinG, carbsG, fatG) > 1000) {
    return { ok: false, message: "Protein, karbo, atau lemak terlalu besar." };
  }

  return {
    ok: true,
    product: {
      barcode,
      name,
      brand: null,
      portionLabel: draft.portionLabel.trim() || "1 sajian",
      calories: Math.round(calories),
      proteinG: Math.round(proteinG * 10) / 10,
      carbsG: Math.round(carbsG * 10) / 10,
      fatG: Math.round(fatG * 10) / 10,
      basis: "serving",
      macrosComplete: true,
    },
  };
}
