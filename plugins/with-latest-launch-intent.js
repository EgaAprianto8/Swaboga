const { withMainActivity } = require("@expo/config-plugins");

const MARKER = "setIntent(intent)";

/**
 * When Android restarts a closed app from its saved task, the tapped link arrives in
 * onNewIntent before JavaScript is running and React Native drops it. Storing it as the
 * current intent lets the app read it as its initial URL.
 */
module.exports = function withLatestLaunchIntent(config) {
  return withMainActivity(config, (modConfig) => {
    const { modResults } = modConfig;
    if (modResults.contents.includes(MARKER)) return modConfig;
    const anchor = /class MainActivity : ReactActivity\(\) \{\n/;
    if (!anchor.test(modResults.contents)) {
      throw new Error("with-latest-launch-intent: MainActivity not recognised.");
    }
    modResults.contents = modResults.contents.replace(
      anchor,
      (match) =>
        `${match}  override fun onNewIntent(intent: android.content.Intent) {\n    setIntent(intent)\n    super.onNewIntent(intent)\n  }\n\n`
    );
    return modConfig;
  });
};
