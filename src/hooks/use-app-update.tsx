import * as Notifications from "expo-notifications";
import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AppState } from "react-native";

import {
  APP_UPDATES_SUPPORTED,
  checkForUpdate,
  INSTALLED_VERSION,
  patchAppUpdateState,
  readAppUpdateState,
  syncAppUpdateTask,
} from "@/services/app-update";
import {
  type AppRelease,
  type AppUpdateState,
  DEFAULT_APP_UPDATE_STATE,
  getAvailableRelease,
  isCheckDue,
} from "@/utils/app-update";

interface AppUpdateContextValue {
  enabled: boolean;
  /** Newer version than the installed one, if there is one. */
  available: AppRelease | null;
  /** True while the notice on Beranda should show. */
  showNotice: boolean;
  /** Resolves to the newer version, or null when this one is the latest. */
  checkNow: () => Promise<AppRelease | null>;
  dismissNotice: () => Promise<void>;
  /** Resolves to false when Android does not allow notifications. */
  setEnabled: (enabled: boolean) => Promise<boolean>;
}

const AppUpdateContext = createContext<AppUpdateContextValue | null>(null);

export function AppUpdateProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppUpdateState>(DEFAULT_APP_UPDATE_STATE);
  const available = getAvailableRelease(state, INSTALLED_VERSION);

  useEffect(() => {
    if (!APP_UPDATES_SUPPORTED) return;
    const checkIfDue = async () => {
      try {
        const saved = await readAppUpdateState();
        setState(saved);
        await syncAppUpdateTask(saved.enabled);
        if (isCheckDue(saved, Date.now())) setState(await checkForUpdate());
      } catch {
        // Offline: the next time the app opens tries again.
      }
    };
    void checkIfDue();
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") void checkIfDue();
    });
    return () => sub.remove();
  }, []);

  const checkNow = useCallback(async () => {
    const next = await checkForUpdate();
    setState(next);
    return getAvailableRelease(next, INSTALLED_VERSION);
  }, []);

  const dismissNotice = useCallback(async () => {
    const version = available?.version ?? null;
    setState(
      await patchAppUpdateState({
        dismissedVersion: version,
        announcedVersion: version,
      })
    );
  }, [available]);

  const setEnabled = useCallback(async (enabled: boolean) => {
    setState(await patchAppUpdateState({ enabled }));
    await syncAppUpdateTask(enabled);
    if (!enabled) return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === "granted";
  }, []);

  const value = useMemo<AppUpdateContextValue>(
    () => ({
      enabled: state.enabled,
      available,
      showNotice:
        state.enabled &&
        available !== null &&
        available.version !== state.dismissedVersion,
      checkNow,
      dismissNotice,
      setEnabled,
    }),
    [available, checkNow, dismissNotice, setEnabled, state]
  );

  return <AppUpdateContext value={value}>{children}</AppUpdateContext>;
}

export function useAppUpdate(): AppUpdateContextValue {
  const ctx = use(AppUpdateContext);
  if (!ctx) {
    throw new Error("useAppUpdate harus dipanggil di dalam AppUpdateProvider.");
  }
  return ctx;
}
