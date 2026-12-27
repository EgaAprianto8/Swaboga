import { getSwabogaRepository } from "@/db/repository";
import {
  DEFAULT_CAMERA_HEIGHT_CM,
  learnCameraHeight,
} from "@/utils/portion-geometry";

const SETTING = "camera_height_cm";

/** How high above the table the user usually holds the phone, in cm. */
export async function getCameraHeight(): Promise<number> {
  try {
    const repo = await getSwabogaRepository();
    return Number(await repo.getSetting(SETTING)) || DEFAULT_CAMERA_HEIGHT_CM;
  } catch {
    return DEFAULT_CAMERA_HEIGHT_CM;
  }
}

/** Remembers the height that a photo with a plate showed. */
export async function rememberCameraHeight(seen: number): Promise<void> {
  try {
    const next = learnCameraHeight(await getCameraHeight(), seen);
    const repo = await getSwabogaRepository();
    await repo.setSetting(SETTING, next.toFixed(1));
  } catch {
    // The next photo with a plate shows it again.
  }
}
