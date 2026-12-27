import { Asset } from "expo-asset";
import type { InferenceSession, Tensor } from "onnxruntime-web/wasm";

import {
  MASK_SIZE,
  type PhotoBox,
  type SegmentPhoto,
} from "../utils/portion-geometry";

const INPUT_SIZE = 1024;
// Colour statistics that SAM models were trained with, for red, green and blue.
const MEAN = [123.675, 116.28, 103.53];
const DEVIATION = [58.395, 57.12, 57.375];

type Runtime = typeof import("onnxruntime-web/wasm");

interface Models {
  runtime: Runtime;
  encoder: InferenceSession;
  decoder: InferenceSession;
}

let models: Promise<Models> | undefined;

async function loadModels(): Promise<Models> {
  const runtime = await import("onnxruntime-web/wasm");
  runtime.env.wasm.numThreads = 1;
  runtime.env.wasm.wasmPaths = {
    wasm: Asset.fromModule(
      require("onnxruntime-web/ort-wasm-simd-threaded.wasm")
    ).uri,
  };
  const [encoder, decoder] = await Promise.all(
    [
      require("@/assets/models/mobile-sam-encoder.onnx"),
      require("@/assets/models/mobile-sam-decoder.onnx"),
    ].map((model) =>
      runtime.InferenceSession.create(Asset.fromModule(model).uri)
    )
  );
  return { runtime, encoder, decoder };
}

async function readPhoto(base64: string): Promise<ImageData> {
  const image = new Image();
  image.src = `data:image/jpeg;base64,${base64}`;
  await image.decode();
  const scale = INPUT_SIZE / Math.max(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

function toTensor({ Tensor }: Runtime, photo: ImageData): Tensor {
  const plane = INPUT_SIZE * INPUT_SIZE;
  const values = new Float32Array(3 * plane);
  for (let y = 0; y < photo.height; y += 1) {
    for (let x = 0; x < photo.width; x += 1) {
      const pixel = (y * photo.width + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        values[channel * plane + y * INPUT_SIZE + x] =
          (photo.data[pixel + channel] - MEAN[channel]) / DEVIATION[channel];
      }
    }
  }
  return new Tensor("float32", values, [1, 3, INPUT_SIZE, INPUT_SIZE]);
}

async function findMask(
  { runtime: { Tensor }, decoder }: Models,
  embedding: Tensor,
  photo: ImageData,
  [left, top, right, bottom]: PhotoBox
): Promise<Uint8Array> {
  const cells = MASK_SIZE * MASK_SIZE;
  const float = (values: number[] | Float32Array, shape: number[]) =>
    new Tensor("float32", Float32Array.from(values), shape);
  const output = await decoder.run({
    image_embeddings: embedding,
    point_coords: float(
      [
        left * photo.width,
        top * photo.height,
        right * photo.width,
        bottom * photo.height,
      ],
      [1, 2, 2]
    ),
    // 2 and 3 mark the top left and bottom right corner of a box.
    point_labels: float([2, 3], [1, 2]),
    mask_input: float(new Float32Array(cells), [1, 1, MASK_SIZE, MASK_SIZE]),
    has_mask_input: float([0], [1]),
    orig_im_size: float([MASK_SIZE, MASK_SIZE], [2]),
  });
  const scores = output.iou_predictions.data as Float32Array;
  const best = scores.indexOf(Math.max(...scores));
  const logits = output.low_res_masks.data as Float32Array;
  return Uint8Array.from(
    logits.subarray(best * cells, (best + 1) * cells),
    (value) => (value > 0 ? 1 : 0)
  );
}

export const segmentPhoto: SegmentPhoto = async (base64, boxes) => {
  models ??= loadModels();
  models.catch(() => {
    models = undefined;
  });
  const loaded = await models;
  const photo = await readPhoto(base64);
  const { image_embeddings: embedding } = await loaded.encoder.run({
    x: toTensor(loaded.runtime, photo),
  });
  const masks: Uint8Array[] = [];
  for (const box of boxes) {
    masks.push(await findMask(loaded, embedding, photo, box));
  }
  return { width: photo.width, height: photo.height, masks };
};

/** Browsers do not tell the focal length of a webcam. */
export function getFocalRatio(): undefined {
  return undefined;
}
