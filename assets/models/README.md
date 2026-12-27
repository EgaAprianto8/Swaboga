# MobileSAM

`mobile-sam-encoder.onnx` and `mobile-sam-decoder.onnx` outline foods in a photo on the phone. The Android module in `modules/food-segmenter` and the web build both use them.

- Source: [MobileSAM](https://github.com/ChaoningZhang/MobileSAM), Apache License 2.0, exported to ONNX in `@geti-ui/smart-tools` 1.7.1, Apache License 2.0.
- Changed here: weights are stored as 8-bit numbers per channel, which reduces both files from 45 MB to 16 MB. The masks overlap the original ones by 96 to 99.9% on eight test photos.
