package expo.modules.foodsegmenter

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.util.Base64
import androidx.exifinterface.media.ExifInterface
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.nio.FloatBuffer
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

private const val INPUT_SIZE = 1024
private const val MASK_SIZE = 256

// Colour statistics that SAM models were trained with, for red, green and blue.
private val MEAN = floatArrayOf(123.675f, 116.28f, 103.53f)
private val DEVIATION = floatArrayOf(58.395f, 57.12f, 57.375f)

/** Outlines foods in a photo on the phone with MobileSAM. */
class FoodSegmenterModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("FoodSegmenter")

    Function("getFocalRatio") { readFocalRatio() }

    // Boxes are [left, top, right, bottom] from 0 to 1.
    AsyncFunction("segment") { base64: String, boxes: List<List<Float>> ->
      segment(base64, boxes)
    }
  }

  /** Focal length of the main back camera divided by the long side of its sensor. */
  private fun readFocalRatio(): Double? {
    val manager = context.getSystemService(CameraManager::class.java) ?: return null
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

  private fun segment(base64: String, boxes: List<List<Float>>): Map<String, Any> {
    val photo = readPhoto(Base64.decode(base64, Base64.DEFAULT))
    val environment = OrtEnvironment.getEnvironment()
    val embedding = openModel(environment, "mobile-sam-encoder.onnx").use { encoder ->
      toTensor(environment, photo).use { input ->
        encoder.run(mapOf("x" to input)).use { output ->
          val values = (output[0] as OnnxTensor).floatBuffer
          FloatArray(values.remaining()).also(values::get)
        }
      }
    }
    val masks = openModel(environment, "mobile-sam-decoder.onnx").use { decoder ->
      boxes.map { box -> findMask(environment, decoder, embedding, photo, box) }
    }
    return mapOf("width" to photo.width, "height" to photo.height, "masks" to masks)
  }

  private fun openModel(environment: OrtEnvironment, name: String): OrtSession {
    val model = context.assets.open(name).use { it.readBytes() }
    return OrtSession.SessionOptions().use { options ->
      options.setIntraOpNumThreads(min(4, Runtime.getRuntime().availableProcessors()))
      environment.createSession(model, options)
    }
  }

  /** The upright photo with its long side at the size the model expects. */
  private fun readPhoto(bytes: ByteArray): Bitmap {
    val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, size)
    val options = BitmapFactory.Options().apply {
      inSampleSize = Integer.highestOneBit(max(1, max(size.outWidth, size.outHeight) / INPUT_SIZE))
    }
    val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
      ?: throw IllegalArgumentException("The photo cannot be decoded")
    val scale = INPUT_SIZE.toFloat() / max(bitmap.width, bitmap.height)
    val matrix = Matrix().apply {
      postScale(scale, scale)
      postRotate(ExifInterface(bytes.inputStream()).rotationDegrees.toFloat())
    }
    return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
  }

  private fun toTensor(environment: OrtEnvironment, photo: Bitmap): OnnxTensor {
    val width = min(INPUT_SIZE, photo.width)
    val height = min(INPUT_SIZE, photo.height)
    val pixels = IntArray(width * height)
    photo.getPixels(pixels, 0, width, 0, 0, width, height)
    val plane = INPUT_SIZE * INPUT_SIZE
    val values = FloatArray(3 * plane)
    for (y in 0 until height) {
      for (x in 0 until width) {
        val pixel = pixels[y * width + x]
        for (channel in 0..2) {
          val colour = (pixel shr (16 - 8 * channel)) and 0xFF
          values[channel * plane + y * INPUT_SIZE + x] = (colour - MEAN[channel]) / DEVIATION[channel]
        }
      }
    }
    return tensor(environment, values, 1, 3, INPUT_SIZE, INPUT_SIZE)
  }

  /** One byte per cell of a 256 x 256 grid over the padded square photo, 1 inside the food. */
  private fun findMask(
    environment: OrtEnvironment,
    decoder: OrtSession,
    embedding: FloatArray,
    photo: Bitmap,
    box: List<Float>
  ): ByteArray {
    val corners = FloatArray(4) { index ->
      box[index] * (if (index % 2 == 0) photo.width else photo.height)
    }
    val inputs = mapOf(
      "image_embeddings" to tensor(environment, embedding, 1, 256, 64, 64),
      "point_coords" to tensor(environment, corners, 1, 2, 2),
      // 2 and 3 mark the top left and bottom right corner of a box.
      "point_labels" to tensor(environment, floatArrayOf(2f, 3f), 1, 2),
      "mask_input" to tensor(environment, FloatArray(MASK_SIZE * MASK_SIZE), 1, 1, MASK_SIZE, MASK_SIZE),
      "has_mask_input" to tensor(environment, floatArrayOf(0f), 1),
      "orig_im_size" to tensor(environment, floatArrayOf(MASK_SIZE.toFloat(), MASK_SIZE.toFloat()), 2)
    )
    try {
      decoder.run(inputs).use { output ->
        val scores = (output.get("iou_predictions").get() as OnnxTensor).floatBuffer
        val best = (0 until scores.remaining()).maxBy { scores.get(it) }
        val logits = (output.get("low_res_masks").get() as OnnxTensor).floatBuffer
        val start = best * MASK_SIZE * MASK_SIZE
        return ByteArray(MASK_SIZE * MASK_SIZE) { if (logits.get(start + it) > 0) 1 else 0 }
      }
    } finally {
      inputs.values.forEach(OnnxTensor::close)
    }
  }

  private fun tensor(environment: OrtEnvironment, values: FloatArray, vararg shape: Int): OnnxTensor =
    OnnxTensor.createTensor(environment, FloatBuffer.wrap(values), LongArray(shape.size) { shape[it].toLong() })
}
