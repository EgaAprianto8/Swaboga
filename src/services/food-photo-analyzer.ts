import { GoogleGenAI } from "@google/genai";

export interface AnalyzedFoodItem {
  name: string;
  portionLabel: string;
  estimatedGrams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface FoodPhotoAnalysisResult {
  isFood: boolean;
  dishTitle: string;
  confidence: "high" | "medium" | "low";
  notes: string;
  items: AnalyzedFoodItem[];
}

export interface AnalyzeFoodPhotoParams {
  apiKey: string;
  base64Image: string;
  mimeType?: string;
  userContext?: string;
}

const FOOD_ANALYSIS_MODEL = "gemini-3.8-flash";

const FOOD_ANALYSIS_SCHEMA = {
  type: "object",
  properties: {
    isFood: {
      type: "boolean",
      description: "True if the photo contains food or beverages.",
    },
    dishTitle: {
      type: "string",
      description:
        "Short Indonesian summary name of the dish, e.g. 'Nasi Ayam Goreng & Tempe'.",
    },
    confidence: {
      type: "string",
      enum: ["high", "medium", "low"],
      description: "Confidence level in identifying ingredients and portions.",
    },
    notes: {
      type: "string",
      description:
        "Short Indonesian note about hidden ingredients (oil, coconut milk, sauce) or estimation assumptions.",
    },
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          portionLabel: { type: "string" },
          estimatedGrams: { type: "number" },
          calories: { type: "number" },
          proteinG: { type: "number" },
          carbsG: { type: "number" },
          fatG: { type: "number" },
        },
        required: [
          "name",
          "portionLabel",
          "estimatedGrams",
          "calories",
          "proteinG",
          "carbsG",
          "fatG",
        ],
      },
    },
  },
  required: ["isFood", "dishTitle", "confidence", "notes", "items"],
} as const;

const SYSTEM_INSTRUCTION =
  "Kamu adalah ahli gizi kuliner Indonesia yang teliti. Tugasmu menganalisis foto makanan dan memecahnya menjadi komponen bahan/lauk yang terlihat di piring beserta perkiraan gramasi dan kandungan gizi (kalori kkal, protein g, karbohidrat g, lemak g) berdasarkan standar porsi umum Indonesia serta TKPI. Jika ada potensi bahan tersembunyi seperti minyak goreng, santan, atau sambal/kecap, cantumkan secara wajar dan jelaskan singkat pada bagian notes. Gunakan bahasa Indonesia yang ringkas.";

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function clampPositive(value: unknown, fallback = 0): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, value);
}

export function stripBase64DataPrefix(raw: string): string {
  const commaIdx = raw.indexOf(",");
  if (raw.startsWith("data:") && commaIdx !== -1) {
    return raw.slice(commaIdx + 1).trim();
  }
  return raw.trim();
}

export function parseFoodAnalysisOutput(rawText: string): FoodPhotoAnalysisResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error("Respons analisis kosong. Silakan coba foto ulang.");
  }

  // Strip optional markdown code fences if a model ever wraps JSON.
  const cleanedJson = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleanedJson) as Record<string, unknown>;
  } catch {
    throw new Error("Format jawaban analisis tidak valid. Silakan coba ulang.");
  }

  const isFood = Boolean(parsed.isFood);
  const dishTitle =
    typeof parsed.dishTitle === "string" && parsed.dishTitle.trim()
      ? parsed.dishTitle.trim()
      : "Sajian Makanan";
  const confidence =
    parsed.confidence === "high" ||
    parsed.confidence === "medium" ||
    parsed.confidence === "low"
      ? parsed.confidence
      : "medium";
  const notes =
    typeof parsed.notes === "string" ? parsed.notes.trim() : "";

  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
  const items: AnalyzedFoodItem[] = rawItems
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === "object")
    )
    .map((item) => {
      const grams = Math.round(clampPositive(item.estimatedGrams, 100));
      const name =
        typeof item.name === "string" && item.name.trim()
          ? item.name.trim()
          : "Makanan";
      const portionLabel =
        typeof item.portionLabel === "string" && item.portionLabel.trim()
          ? item.portionLabel.trim()
          : `${grams} g`;

      return {
        name,
        portionLabel,
        estimatedGrams: grams,
        calories: Math.round(clampPositive(item.calories, 0)),
        proteinG: round1(clampPositive(item.proteinG, 0)),
        carbsG: round1(clampPositive(item.carbsG, 0)),
        fatG: round1(clampPositive(item.fatG, 0)),
      };
    })
    .filter((item) => item.calories > 0 || item.estimatedGrams > 0);

  return {
    isFood,
    dishTitle,
    confidence,
    notes,
    items,
  };
}

function mapFriendlyApiError(err: unknown): Error {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();

  if (lower.includes("401") || lower.includes("403") || lower.includes("api key")) {
    return new Error(
      "API key Gemini tidak valid atau ditolak. Periksa kembali key Anda di Profil."
    );
  }
  if (lower.includes("429") || lower.includes("quota") || lower.includes("rate")) {
    return new Error(
      "Batas permintaan API tercapai sementara. Tunggu sebentar lalu coba lagi."
    );
  }
  if (lower.includes("network") || lower.includes("fetch")) {
    return new Error(
      "Gagal terhubung ke layanan Gemini. Periksa koneksi internet Anda."
    );
  }
  return new Error(
    message || "Terjadi kesalahan saat menganalisis foto makanan."
  );
}

export async function analyzeFoodPhoto({
  apiKey,
  base64Image,
  mimeType = "image/jpeg",
  userContext,
}: AnalyzeFoodPhotoParams): Promise<FoodPhotoAnalysisResult> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error("API key belum diatur.");
  }

  const cleanBase64 = stripBase64DataPrefix(base64Image);
  if (!cleanBase64) {
    throw new Error("Data gambar tidak valid.");
  }

  const promptText = userContext?.trim()
    ? `Analisis makanan pada foto ini. Catatan tambahan pengguna: "${userContext.trim()}". Pecah setiap komponen hidangan beserta perkiraan gramasi, kalori, protein, karbohidrat, dan lemak.`
    : "Analisis makanan pada foto ini. Pecah setiap komponen hidangan beserta perkiraan gramasi, kalori, protein, karbohidrat, dan lemak.";

  try {
    const client = new GoogleGenAI({ apiKey: trimmedKey });
    const interaction = await client.interactions.create({
      model: FOOD_ANALYSIS_MODEL,
      store: false,
      system_instruction: SYSTEM_INSTRUCTION,
      input: [
        { type: "text", text: promptText },
        {
          type: "image",
          data: cleanBase64,
          mime_type: mimeType,
        },
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: FOOD_ANALYSIS_SCHEMA as unknown as Record<string, unknown>,
      },
    });

    const outputText = interaction.output_text ?? "";
    return parseFoodAnalysisOutput(outputText);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Format jawaban")) {
      throw err;
    }
    if (err instanceof Error && err.message.startsWith("Respons analisis")) {
      throw err;
    }
    throw mapFriendlyApiError(err);
  }
}
