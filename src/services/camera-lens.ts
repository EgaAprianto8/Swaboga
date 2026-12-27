import { requireOptionalNativeModule } from "expo";

const lens = requireOptionalNativeModule<{ getFocalRatio(): number | null }>(
  "CameraLens"
);

/** Focal length divided by the long side of the sensor, if the phone tells it. */
export function getFocalRatio(): number | undefined {
  return lens?.getFocalRatio() ?? undefined;
}
