const fs = require("node:fs");
const path = require("node:path");
const { withDangerousMod } = require("@expo/config-plugins");

// Android's shortest allowed interval for system widget updates.
const UPDATE_PERIOD_MS = 1_800_000;

/**
 * expo-widgets turns periodic updates off, so a closed app would keep showing
 * yesterday's numbers. This lets Android redraw the widget every 30 minutes.
 * List this plugin before "expo-widgets": the mod added first runs last.
 */
module.exports = function withWidgetRefresh(config) {
  return withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const xmlDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "res",
        "xml"
      );
      const files = fs.existsSync(xmlDir)
        ? fs.readdirSync(xmlDir).filter((name) => name.endsWith(".xml"))
        : [];
      let patched = 0;
      for (const name of files) {
        const file = path.join(xmlDir, name);
        const xml = fs.readFileSync(file, "utf8");
        if (!xml.includes("<appwidget-provider")) continue;
        fs.writeFileSync(
          file,
          xml.replace(
            /android:updatePeriodMillis="\d+"/,
            `android:updatePeriodMillis="${UPDATE_PERIOD_MS}"`
          )
        );
        patched += 1;
      }
      if (patched === 0) {
        throw new Error("with-widget-refresh: no widget definition found.");
      }
      return modConfig;
    },
  ]);
};
