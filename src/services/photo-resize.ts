import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import type { SegmenterPhoto } from "./food-segmenter";

/** SAM 3 works at about this size, so a larger photo only takes longer to send. */
const LONG_SIDE = 1024;

export async function resizeForSegmenter(
  uri: string
): Promise<SegmenterPhoto> {
  const photo = await ImageManipulator.manipulate(uri).renderAsync();
  const resized = await ImageManipulator.manipulate(photo)
    .resize(
      photo.width >= photo.height
        ? { width: LONG_SIDE }
        : { height: LONG_SIDE }
    )
    .renderAsync();
  const { base64, width, height } = await resized.saveAsync({
    base64: true,
    compress: 0.8,
    format: SaveFormat.JPEG,
  });
  if (!base64) throw new Error("The photo cannot be resized");
  return { base64, width, height };
}
