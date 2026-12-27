package expo.modules.cameralens

import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.math.max

class CameraLensModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CameraLens")

    Function("getFocalRatio") { readFocalRatio() }
  }

  /** Focal length of the main back camera divided by the long side of its sensor. */
  private fun readFocalRatio(): Double? {
    val manager = appContext.reactContext?.getSystemService(CameraManager::class.java) ?: return null
    return runCatching {
      manager.cameraIdList.firstNotNullOfOrNull { id ->
        val camera = manager.getCameraCharacteristics(id)
        val isBack = camera.get(CameraCharacteristics.LENS_FACING) == CameraCharacteristics.LENS_FACING_BACK
        val focal = camera.get(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS)?.firstOrNull()
        val sensor = camera.get(CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE)
        if (isBack && focal != null && sensor != null) {
          (focal / max(sensor.width, sensor.height)).toDouble()
        } else {
          null
        }
      }
    }.getOrNull()
  }
}
