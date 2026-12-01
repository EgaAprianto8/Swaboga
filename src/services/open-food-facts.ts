export interface BarcodeProduct {
  barcode: string;
  name: string;
  brand: string | null;
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  basis: "serving" | "100g";
}

export type BarcodeLookupResult =
  | { status: "found"; product: BarcodeProduct }
  | { status: "not_found"; barcode: string }
  | { status: "error"; message: string };

interface OpenFoodFactsApiResponse {
  status?: number;
  code?: string;
  product?: {
    product_name?: string;
    product_name_id?: string;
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
    prod.product_name_id?.trim() || prod.product_name?.trim() || "";
  if (!rawName) {
    return { status: "not_found", barcode };
  }

  const brand = prod.brands?.split(",")[0]?.trim() || null;
  const displayName =
    brand && !rawName.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} ${rawName}`
      : rawName;

  const kcalServing = toFiniteNumber(nutriments["energy-kcal_serving"]);
  const kcal100g =
    toFiniteNumber(nutriments["energy-kcal_100g"]) ??
    toFiniteNumber(nutriments["energy-kcal"]) ??
    (() => {
      const kj = toFiniteNumber(nutriments["energy-kj_100g"]);
      return kj !== null ? kj / 4.184 : null;
    })();

  const useServing = kcalServing !== null && kcalServing > 0;
  const suffix = useServing ? "_serving" : "_100g";

  const calories = Math.round(useServing ? kcalServing : (kcal100g ?? 0));
  const proteinG = round1(
    toFiniteNumber(nutriments[`proteins${suffix}`]) ??
      toFiniteNumber(nutriments.proteins) ??
      0
  );
  const carbsG = round1(
    toFiniteNumber(nutriments[`carbohydrates${suffix}`]) ??
      toFiniteNumber(nutriments.carbohydrates) ??
      0
  );
  const fatG = round1(
    toFiniteNumber(nutriments[`fat${suffix}`]) ??
      toFiniteNumber(nutriments.fat) ??
      0
  );

  const portionLabel = useServing
    ? prod.serving_size?.trim() || "1 sajian"
    : "100 g";

  return {
    status: "found",
    product: {
      barcode,
      name: displayName,
      brand,
      portionLabel,
      calories,
      proteinG,
      carbsG,
      fatG,
      basis: useServing ? "serving" : "100g",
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
    const url = `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=code,product_name,product_name_id,brands,serving_size,serving_quantity,nutriments`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "Swaboga/1.0 (https://github.com/EgaAprianto8/Swaboga)",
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
