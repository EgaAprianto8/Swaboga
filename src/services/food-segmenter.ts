import { requireOptionalNativeModule } from "expo";

import type { PhotoMasks, SegmentPhoto } from "../utils/portion-geometry";

interface FoodSegmenterModule {
  getFocalRatio(): number | null;
  segment(
    base64: string,
    boxes: readonly (readonly number[])[]
  ): Promise<PhotoMasks>;
}

const segmenter =
  requireOptionalNativeModule<FoodSegmenterModule>("FoodSegmenter");

/** Outlines each box in the photo on the phone. Undefined where it cannot run. */
export const segmentPhoto: SegmentPhoto | undefined =
  segmenter ? (base64, boxes) => segmenter.segment(base64, boxes) : undefined;

/** Focal length divided by the long side of the sensor, if the phone tells it. */
export function getFocalRatio(): number | undefined {
  return segmenter?.getFocalRatio() ?? undefined;
}
