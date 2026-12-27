const RELEASE_PAGE_PREFIX =
  "https://github.com/EgaAprianto8/Swaboga/releases/";
const CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000;

export const APP_UPDATE_STORAGE_KEY = "kaloop_app_update";

export interface AppRelease {
  version: string;
  /** Changes in this version, one per line. Empty when they could not be read. */
  notes: string[];
  apkUrl: string;
}

export interface AppUpdateState {
  enabled: boolean;
  lastCheckedAt: number;
  latest: AppRelease | null;
  /** Version the user already knows about, so it is announced only once. */
  announcedVersion: string | null;
  /** Version whose notice on Beranda was closed. */
  dismissedVersion: string | null;
}

export const DEFAULT_APP_UPDATE_STATE: AppUpdateState = {
  enabled: true,
  lastCheckedAt: 0,
  latest: null,
  announcedVersion: null,
  dismissedVersion: null,
};

function parseVersion(version: string): number[] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version.trim());
  return match ? match.slice(1).map(Number) : null;
}

export function isNewerVersion(candidate: string, installed: string): boolean {
  const next = parseVersion(candidate);
  const current = parseVersion(installed);
  if (!next || !current) return false;
  for (let i = 0; i < next.length; i++) {
    if (next[i] !== current[i]) return next[i] > current[i];
  }
  return false;
}

/** The release workflow names every APK this way. */
function buildRelease(tag: string, notes: string[]): AppRelease | null {
  if (!parseVersion(tag)) return null;
  const version = tag.trim().replace(/^v/, "");
  return {
    version,
    notes,
    apkUrl: `${RELEASE_PAGE_PREFIX}download/v${version}/kaloop-${version}.apk`,
  };
}

/** Reads GitHub's "latest release" answer. */
export function parseGitHubRelease(payload: unknown): AppRelease | null {
  if (typeof payload !== "object" || payload === null) return null;
  const { tag_name: tag, body } = payload as Record<string, unknown>;
  if (typeof tag !== "string") return null;
  const notes = (typeof body === "string" ? body : "")
    .split(/\r?\n/)
    .filter((line) => /^[-*] /.test(line))
    .map((line) => line.slice(2).trim())
    .filter(Boolean);
  return buildRelease(tag, notes);
}

/** Reads the address that github.com's "latest release" page redirects to. */
export function parseReleasePageUrl(url: string): AppRelease | null {
  const prefix = `${RELEASE_PAGE_PREFIX}tag/`;
  if (!url.toLowerCase().startsWith(prefix.toLowerCase())) return null;
  return buildRelease(url.slice(prefix.length), []);
}

export function parseAppUpdateState(raw: string | null): AppUpdateState {
  if (!raw) return DEFAULT_APP_UPDATE_STATE;
  try {
    return { ...DEFAULT_APP_UPDATE_STATE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_APP_UPDATE_STATE;
  }
}

export function isCheckDue(state: AppUpdateState, nowMs: number): boolean {
  if (!state.enabled) return false;
  const elapsed = nowMs - state.lastCheckedAt;
  // A negative gap means that the phone's clock was moved back.
  return elapsed < 0 || elapsed >= CHECK_INTERVAL_MS;
}

export function getAvailableRelease(
  state: AppUpdateState,
  installedVersion: string
): AppRelease | null {
  return state.latest && isNewerVersion(state.latest.version, installedVersion)
    ? state.latest
    : null;
}
