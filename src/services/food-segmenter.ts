import {
  dropSpecks,
  type Outline,
  type PhotoBox,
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

const SEGMENT_URL = "https://serverless.roboflow.com/sam3";
const PLATE = "plate";
const FOODS = ["food", "drink"];
const MIN_CONFIDENCE = 0.4;
const TIMEOUT_MS = 20_000;
/** The user is already waiting by then, and has usable outlines. */
const BOXES_TIMEOUT_MS = 8_000;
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
  return dropSpecks(outlines);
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

async function askSegmenter(
  apiKey: string,
  task: "concept_segment" | "visual_segment",
  base64: string,
  question: object,
  timeoutMs: number
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${SEGMENT_URL}/${task}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        image: { type: "base64", value: base64 },
        format: "polygon",
        ...question,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const reason = ACCOUNT_ERRORS[response.status];
      throw reason
        ? new SegmenterAccountError(reason)
        : new Error(`Roboflow answered ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Outlines plates and foods with SAM 3 on Roboflow, in one request. */
export async function outlinePhoto(
  apiKey: string,
  { uri, base64, width, height }: SegmenterPhoto
): Promise<PhotoOutlines> {
  const answer = await askSegmenter(
    apiKey,
    "concept_segment",
    base64,
    { prompts: [PLATE, ...FOODS].map((text) => ({ type: "text", text })) },
    TIMEOUT_MS
  );
  return {
    uri,
    width,
    height,
    plates: readObjects(answer, [PLATE]),
    foods: readObjects(answer, FOODS),
  };
}

/** Outlines the food in each box, in one request. The words alone often draw one line around touching foods. */
export async function outlineBoxes(
  apiKey: string,
  { base64, width, height }: SegmenterPhoto,
  boxes: readonly PhotoBox[]
): Promise<Outline[][]> {
  const answer = await askSegmenter(
    apiKey,
    "visual_segment",
    base64,
    {
      prompts: {
        prompts: boxes.map(([left, top, right, bottom]) => ({
          box: {
            x: ((left + right) / 2) * width,
            y: ((top + bottom) / 2) * height,
            width: (right - left) * width,
            height: (bottom - top) * height,
          },
        })),
      },
      multimask_output: false,
    },
    BOXES_TIMEOUT_MS
  );
  const found = toRecords((answer as { predictions?: unknown } | null)?.predictions);
  if (found.length !== boxes.length) {
    throw new Error("Roboflow left out some boxes");
  }
  return found.map(({ confidence, masks }) =>
    Number(confidence) >= MIN_CONFIDENCE ? readOutlines(masks) : []
  );
}
