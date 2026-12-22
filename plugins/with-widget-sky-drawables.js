const fs = require("node:fs");
const path = require("node:path");
const { withDangerousMod } = require("@expo/config-plugins");

/**
 * Copies pre-rendered Pagi/Siang/Malam sky backdrop PNGs and compact metric icon PNGs
 * from `assets/widget/` into Android `res/drawable-nodpi` during `expo prebuild`.
 */
module.exports = function withWidgetSkyDrawables(config) {
  return withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const srcDir = path.join(projectRoot, "assets", "widget");
      const dstDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "res",
        "drawable-nodpi"
      );

      fs.mkdirSync(dstDir, { recursive: true });
      if (fs.existsSync(srcDir)) {
        for (const fileName of fs.readdirSync(srcDir)) {
          if (fileName.toLowerCase().endsWith(".png")) {
            fs.copyFileSync(
              path.join(srcDir, fileName),
              path.join(dstDir, fileName)
            );
          }
        }
      }
      return modConfig;
    },
  ]);
};
