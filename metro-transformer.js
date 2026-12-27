const expoTransformer = require("@expo/metro-config/babel-transformer");

/**
 * onnxruntime-web holds an import() of a file that is only known at runtime.
 * Metro refuses it unless a comment says to leave it alone.
 */
module.exports.transform = ({ src, filename, ...rest }) =>
  expoTransformer.transform({
    ...rest,
    filename,
    src: filename.includes("onnxruntime-web")
      ? src.replaceAll("webpackIgnore:true", "webpackIgnore: true")
      : src,
  });
