import {
  MASK_SIZE,
  type PhotoBox,
  type PhotoMasks,
} from "../utils/portion-geometry";

export interface SegmenterPhoto {
  base64: string;
  width: number;
  height: number;
}

type Point = readonly [x: number, y: number];

/** Roboflow refused the request, which the user has to solve in their account. */
export class SegmenterAccountError extends Error {}

const SEGMENT_URL = "https://serverless.roboflow.com/sam3/visual_segment";
const TIMEOUT_MS = 20_000;
const ACCOUNT_ERRORS: Record<number, string> = {
  401: "API key Roboflow ditolak. Periksa di Pengaturan.",
  402: "Jatah gratis Roboflow bulan ini habis.",
  403: "API key Roboflow ditolak. Periksa di Pengaturan.",
};

/** The outlines of the best match, in pixels of the photo that was sent. */
export function readOutlines(answer: unknown): Point[][] {
  const { predictions } = (answer ?? {}) as { predictions?: unknown };
  const best = (Array.isArray(predictions) ? predictions : [])
    .filter((entry) => Array.isArray(entry?.masks))
    .sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0))[0];
  return ((best?.masks ?? []) as unknown[]).flatMap((outline) => {
    const points = (Array.isArray(outline) ? outline : []).filter(
      (point): point is Point =>
        Array.isArray(point) &&
        Number.isFinite(point[0]) &&
        Number.isFinite(point[1])
    );
    return points.length >= 3 ? [points] : [];
  });
}

/** Marks the cells whose centre lies inside one of the outlines. */
export function fillOutlines(
  outlines: readonly (readonly Point[])[],
  photo: { width: number; height: number }
): Uint8Array {
  const cell = Math.max(photo.width, photo.height) / MASK_SIZE;
  const mask = new Uint8Array(MASK_SIZE * MASK_SIZE);
  for (const outline of outlines) {
    for (let row = 0; row < MASK_SIZE; row += 1) {
      const y = (row + 0.5) * cell;
      const crossings: number[] = [];
      outline.forEach(([x1, y1], index) => {
        const [x2, y2] = outline[(index + 1) % outline.length];
        if (y1 <= y !== y2 <= y) {
          crossings.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
        }
      });
      crossings.sort((a, b) => a - b);
      for (let pair = 0; pair + 1 < crossings.length; pair += 2) {
        const first = Math.max(0, Math.ceil(crossings[pair] / cell - 0.5));
        const last = Math.min(
          MASK_SIZE - 1,
          Math.floor(crossings[pair + 1] / cell - 0.5)
        );
        if (last >= first) {
          mask.fill(1, row * MASK_SIZE + first, row * MASK_SIZE + last + 1);
        }
      }
    }
  }
  return mask;
}

async function requestMask(
  apiKey: string,
  { base64, width, height }: SegmenterPhoto,
  [left, top, right, bottom]: PhotoBox
): Promise<Uint8Array> {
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
        // Roboflow reads x and y as the centre of the box.
        prompts: {
          prompts: [
            {
              box: {
                x: ((left + right) / 2) * width,
                y: ((top + bottom) / 2) * height,
                width: (right - left) * width,
                height: (bottom - top) * height,
              },
            },
          ],
        },
        multimask_output: false,
        format: "json",
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const reason = ACCOUNT_ERRORS[response.status];
      throw reason
        ? new SegmenterAccountError(reason)
        : new Error(`Roboflow answered ${response.status}`);
    }
    return fillOutlines(readOutlines(await response.json()), { width, height });
  } finally {
    clearTimeout(timer);
  }
}

/** Outlines each box in the photo with SAM 3 on Roboflow. One request per box. */
export async function segmentPhoto(
  apiKey: string,
  photo: SegmenterPhoto,
  boxes: readonly PhotoBox[]
): Promise<PhotoMasks> {
  const masks = await Promise.all(
    boxes.map((box) => requestMask(apiKey, photo, box))
  );
  return { width: photo.width, height: photo.height, masks };
}
