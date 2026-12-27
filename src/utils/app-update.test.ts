import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_APP_UPDATE_STATE,
  getAvailableRelease,
  isCheckDue,
  isNewerVersion,
  parseAppUpdateState,
  parseGitHubRelease,
  parseReleasePageUrl,
} from "./app-update";

test("isNewerVersion compares numbers, not text", () => {
  assert.equal(isNewerVersion("1.10.0", "1.9.9"), true);
  assert.equal(isNewerVersion("v1.4.1", "1.4.0"), true);
  assert.equal(isNewerVersion("1.4.0", "1.4.0"), false);
  assert.equal(isNewerVersion("1.3.9", "1.4.0"), false);
  assert.equal(isNewerVersion("2.0.0-beta", "1.4.0"), false);
});

test("parseGitHubRelease keeps the changes and leaves out the install note", () => {
  const release = parseGitHubRelease({
    tag_name: "v1.5.0",
    body: "\r\n- Kabar versi baru\r\n- Perbaikan\r\n\r\nUntuk ponsel Android 64-bit.\r\n",
  });
  assert.deepEqual(release, {
    version: "1.5.0",
    notes: ["Kabar versi baru", "Perbaikan"],
    apkUrl:
      "https://github.com/EgaAprianto8/Swaboga/releases/download/v1.5.0/kaloop-1.5.0.apk",
  });
});

test("parseGitHubRelease rejects answers that are not a release", () => {
  assert.equal(parseGitHubRelease({ message: "API rate limit exceeded" }), null);
  assert.equal(parseGitHubRelease({ tag_name: "../../x" }), null);
  assert.equal(parseGitHubRelease(null), null);
});

test("parseReleasePageUrl reads the version from the redirect", () => {
  assert.equal(
    parseReleasePageUrl(
      "https://github.com/EgaAprianto8/swaboga/releases/tag/v1.5.0"
    )?.version,
    "1.5.0"
  );
  assert.equal(
    parseReleasePageUrl("https://github.com/EgaAprianto8/Swaboga/releases"),
    null
  );
  assert.equal(
    parseReleasePageUrl("https://example.com/releases/tag/v9.0.0"),
    null
  );
});

test("isCheckDue waits 12 hours and respects the switch", () => {
  const now = Date.UTC(2026, 11, 27, 12);
  const hoursAgo = (hours: number) => ({
    ...DEFAULT_APP_UPDATE_STATE,
    lastCheckedAt: now - hours * 3_600_000,
  });
  assert.equal(isCheckDue(DEFAULT_APP_UPDATE_STATE, now), true);
  assert.equal(isCheckDue(hoursAgo(11), now), false);
  assert.equal(isCheckDue(hoursAgo(12), now), true);
  assert.equal(isCheckDue(hoursAgo(-1), now), true);
  assert.equal(isCheckDue({ ...hoursAgo(48), enabled: false }, now), false);
});

test("a stored release stops being offered once it is installed", () => {
  const state = parseAppUpdateState(
    JSON.stringify({ latest: { version: "1.5.0", notes: [], apkUrl: "" } })
  );
  assert.equal(state.enabled, true);
  assert.equal(getAvailableRelease(state, "1.4.0")?.version, "1.5.0");
  assert.equal(getAvailableRelease(state, "1.5.0"), null);
  assert.deepEqual(parseAppUpdateState("{"), DEFAULT_APP_UPDATE_STATE);
});
