import {
  areaOf,
  boundsOf,
  type Outline,
  type PhotoOutlines,
  type Point,
} from "../utils/photo-outlines";

export interface SegmenterPhoto {
  uri: string;
  base64: string;
  width: number;
  height: number;
}

/** Roboflow refused the request, which the user has to solve in their account. */
export class SegmenterAccountError extends Error {}

const SEGMENT_URL = "https://serverless.roboflow.com/sam3/concept_segment";
const PLATE = "plate";
const FOODS = ["food", "drink"];
const MIN_CONFIDENCE = 0.4;
/** Outlines this small next to the main one are specks, not food. */
const MIN_OUTLINE_SHARE = 0.01;
const TIMEOUT_MS = 20_000;
const ACCOUNT_ERRORS: Record<number, string> = {
  401: "API key Roboflow ditolak. Periksa di Pengaturan.",
  402: "Jatah gratis Roboflow bulan ini habis.",
  403: "API key Roboflow ditolak. Periksa di Pengaturan.",
};

const toRecords = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.filter((entry) => entry !== null && typeof entry === "object")
    : [];

function readOutlines(masks: unknown): Outline[] {
  const outlines = (Array.isArray(masks) ? masks : []).flatMap((outline) => {
    const points = (Array.isArray(outline) ? outline : []).filter(
      (point): point is Point =>
        Array.isArray(point) &&
        Number.isFinite(point[0]) &&
        Number.isFinite(point[1])
    );
    return points.length >= 3 ? [points] : [];
  });
  const sizes = outlines.map((outline) => areaOf(boundsOf([outline])));
  const smallest = MIN_OUTLINE_SHARE * Math.max(...sizes);
  return outlines.filter((_, index) => sizes[index] > smallest);
}

/** The outlines of every object found for each of the words. */
export function readObjects(
  answer: unknown,
  words: readonly string[]
): Outline[][] {
  const { prompt_results } = (answer ?? {}) as { prompt_results?: unknown };
  return toRecords(prompt_results)
    .filter(({ echo }) =>
      words.includes((echo as { text?: string } | null)?.text ?? "")
    )
    .flatMap(({ predictions }) => toRecords(predictions))
    .filter(({ confidence }) => Number(confidence) >= MIN_CONFIDENCE)
    .map(({ masks }) => readOutlines(masks))
    .filter((outlines) => outlines.length > 0);
}

/** Outlines plates and foods with SAM 3 on Roboflow, in one request. */
export async function outlinePhoto(
  apiKey: string,
  { uri, base64, width, height }: SegmenterPhoto
): Promise<PhotoOutlines> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(SEGMENT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        image: { type: "base64", value: base64 },
        prompts: [PLATE, ...FOODS].map((text) => ({ type: "text", text })),
        format: "polygon",
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const reason = ACCOUNT_ERRORS[response.status];
      throw reason
        ? new SegmenterAccountError(reason)
        : new Error(`Roboflow answered ${response.status}`);
    }
    const answer: unknown = await response.json();
    return {
      uri,
      width,
      height,
      plates: readObjects(answer, [PLATE]),
      foods: readObjects(answer, FOODS),
    };
  } finally {
    clearTimeout(timer);
  }
}
