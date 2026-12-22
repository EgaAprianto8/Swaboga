import type { BarcodeProduct } from "@/types/nutrition";

export type { BarcodeProduct };

export type BarcodeLookupResult =
  | { status: "found"; product: BarcodeProduct }
  | { status: "missing_nutrition"; barcode: string; name: string | null }
  | { status: "not_found"; barcode: string }
  | { status: "error"; message: string };

interface OpenFoodFactsApiResponse {
  status?: number;
  code?: string;
  product?: {
    product_name?: string;
    product_name_id?: string;
    product_name_en?: string;
    brands?: string;
    serving_size?: string;
    serving_quantity?: number | string;
    nutriments?: Record<string, number | string | undefined>;
  };
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function normalizeBarcode(raw: string): string {
  return raw.replace(/\s+/g, "").trim();
}

export function isValidBarcode(barcode: string): boolean {
  return /^\d{8,14}$/.test(barcode);
}

type Nutriments = Record<string, number | string | undefined>;

interface NutrientSet {
  calories: number;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
}

/** Reads one complete set so values with different bases never get mixed. */
function readNutrientSet(
  nutriments: Nutriments,
  suffix: string
): NutrientSet | null {
  const read = (key: string) => toFiniteNumber(nutriments[`${key}${suffix}`]);

  const kj = read("energy-kj") ?? read("energy");
  const calories = read("energy-kcal") ?? (kj !== null ? kj / 4.184 : null);
  if (calories === null) return null;

  const proteinG = read("proteins");
  const carbsG = read("carbohydrates");
  const fatG = read("fat");

  // Zero energy next to real macros is an entry error, not a zero-calorie food.
  const macroKcal = (proteinG ?? 0) * 4 + (carbsG ?? 0) * 4 + (fatG ?? 0) * 9;
  if (calories <= 0 && macroKcal >= 5) return null;

  return { calories, proteinG, carbsG, fatG };
}

/** Parses Open Food Facts v2 payload into a Swaboga-ready nutrition product. */
export function parseOpenFoodFactsResponse(
  barcode: string,
  payload: OpenFoodFactsApiResponse
): BarcodeLookupResult {
  if (payload.status !== 1 || !payload.product) {
    return { status: "not_found", barcode };
  }

  const prod = payload.product;
  const nutriments = prod.nutriments ?? {};

  const rawName =
    prod.product_name_id?.trim() ||
    prod.product_name?.trim() ||
    prod.product_name_en?.trim() ||
    "";
  const brand = prod.brands?.split(",")[0]?.trim() || null;
  const displayName =
    brand && !rawName.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} ${rawName}`.trim()
      : rawName;

  // Some products only have values entered in the "prepared" columns.
  const serving =
    readNutrientSet(nutriments, "_serving") ??
    readNutrientSet(nutriments, "_prepared_serving");
  const per100g =
    readNutrientSet(nutriments, "_100g") ??
    readNutrientSet(nutriments, "_prepared_100g");

  const useServing = serving !== null && serving.calories > 0;
  const values = useServing ? serving : (per100g ?? serving);
  if (!values) {
    return { status: "missing_nutrition", barcode, name: displayName || null };
  }

  const basis = values === serving ? "serving" : "100g";

  return {
    status: "found",
    product: {
      barcode,
      name: displayName || `Produk ${barcode}`,
      brand,
      portionLabel:
        basis === "serving"
          ? prod.serving_size?.trim() || "1 sajian"
          : "100 g",
      calories: Math.round(values.calories),
      proteinG: round1(values.proteinG ?? 0),
      carbsG: round1(values.carbsG ?? 0),
      fatG: round1(values.fatG ?? 0),
      basis,
      macrosComplete:
        values.proteinG !== null &&
        values.carbsG !== null &&
        values.fatG !== null,
    },
  };
}

export async function fetchProductByBarcode(
  rawBarcode: string
): Promise<BarcodeLookupResult> {
  const barcode = normalizeBarcode(rawBarcode);
  if (!isValidBarcode(barcode)) {
    return {
      status: "error",
      message: "Format barcode tidak valid. Masukkan 8–14 digit angka.",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=code,product_name,product_name_id,product_name_en,brands,serving_size,serving_quantity,nutriments`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "Kaloop/1.0 (https://github.com/EgaAprianto8/Kaloop)",
      },
    });

    if (response.status === 404) {
      return { status: "not_found", barcode };
    }
    if (!response.ok) {
      return {
        status: "error",
        message: `Server Open Food Facts merespons ${response.status}.`,
      };
    }

    const json = (await response.json()) as OpenFoodFactsApiResponse;
    return parseOpenFoodFactsResponse(barcode, json);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return {
        status: "error",
        message: "Waktu permintaan habis. Periksa koneksi internet Anda.",
      };
    }
    return {
      status: "error",
      message: "Tidak dapat terhubung ke Open Food Facts. Periksa internet Anda.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
