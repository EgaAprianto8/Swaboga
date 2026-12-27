import * as BackgroundTask from "expo-background-task";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { AppState, Platform } from "react-native";

import { getSwabogaRepository } from "@/db/repository";
import {
  APP_UPDATE_STORAGE_KEY,
  type AppRelease,
  type AppUpdateState,
  getAvailableRelease,
  isCheckDue,
  parseAppUpdateState,
  parseGitHubRelease,
  parseReleasePageUrl,
} from "@/utils/app-update";

const LATEST_RELEASE_API =
  "https://api.github.com/repos/EgaAprianto8/Swaboga/releases/latest";
const LATEST_RELEASE_PAGE =
  "https://github.com/EgaAprianto8/Swaboga/releases/latest";
const REQUEST_TIMEOUT_MS = 10_000;
const UPDATE_TASK = "kaloop-app-update";
const UPDATE_CHANNEL_ID = "app-updates";
const TASK_INTERVAL_MINUTES = 12 * 60;

export const APP_UPDATE_ROUTE = "/app-update";
export const INSTALLED_VERSION = Constants.expoConfig?.version ?? "0.0.0";
/** The APK on GitHub is for Android only. */
export const APP_UPDATES_SUPPORTED = Platform.OS === "android";

export async function readAppUpdateState(): Promise<AppUpdateState> {
  const repository = await getSwabogaRepository();
  return parseAppUpdateState(await repository.getSetting(APP_UPDATE_STORAGE_KEY));
}

export async function patchAppUpdateState(
  patch: Partial<AppUpdateState>
): Promise<AppUpdateState> {
  const repository = await getSwabogaRepository();
  const next = { ...(await readAppUpdateState()), ...patch };
  await repository.setSetting(APP_UPDATE_STORAGE_KEY, JSON.stringify(next));
  return next;
}

async function request(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLatestRelease(): Promise<AppRelease> {
  // GitHub allows 60 API calls an hour per IP address, which phones on mobile
  // data share. The release page has no such limit but gives only the version.
  try {
    const response = await request(LATEST_RELEASE_API, {
      headers: { Accept: "application/vnd.github+json" },
    });
    const release = response.ok
      ? parseGitHubRelease(await response.json())
      : null;
    if (release) return release;
  } catch {
    // The page below is tried next.
  }
  const page = await request(LATEST_RELEASE_PAGE, { method: "HEAD" });
  const release = parseReleasePageUrl(page.url);
  if (!release) throw new Error("Versi terbaru tidak bisa dibaca.");
  return release;
}

export async function checkForUpdate(): Promise<AppUpdateState> {
  const latest = await fetchLatestRelease();
  return patchAppUpdateState({ latest, lastCheckedAt: Date.now() });
}

async function announceUpdate(state: AppUpdateState): Promise<void> {
  const release = getAvailableRelease(state, INSTALLED_VERSION);
  if (!release || release.version === state.announcedVersion) return;
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") return;

  await Notifications.setNotificationChannelAsync(UPDATE_CHANNEL_ID, {
    name: "Versi baru Kaloop",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `Kaloop ${release.version} tersedia`,
      body: release.notes[0] ?? "Ketuk untuk melihat dan mengunduhnya.",
      data: { route: APP_UPDATE_ROUTE },
    },
    trigger: { channelId: UPDATE_CHANNEL_ID },
  });
  await patchAppUpdateState({ announcedVersion: release.version });
}

/** Must run while the bundle loads, because Android starts the task without a screen. */
export function defineAppUpdateTask(): void {
  if (!APP_UPDATES_SUPPORTED) return;
  TaskManager.defineTask(UPDATE_TASK, async () => {
    try {
      // The open app checks by itself and shows the result on Beranda.
      if (AppState.currentState === "active") {
        return BackgroundTask.BackgroundTaskResult.Success;
      }
      const state = await readAppUpdateState();
      if (isCheckDue(state, Date.now())) {
        await announceUpdate(await checkForUpdate());
      }
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function syncAppUpdateTask(enabled: boolean): Promise<void> {
  if (!APP_UPDATES_SUPPORTED) return;
  const registered = await TaskManager.isTaskRegisteredAsync(UPDATE_TASK);
  if (enabled && !registered) {
    await BackgroundTask.registerTaskAsync(UPDATE_TASK, {
      minimumInterval: TASK_INTERVAL_MINUTES,
    });
  } else if (!enabled && registered) {
    await BackgroundTask.unregisterTaskAsync(UPDATE_TASK);
  }
}
