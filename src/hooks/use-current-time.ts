import { useMemo, useSyncExternalStore } from "react";
import { AppState } from "react-native";

import { toLocalDateKey } from "@/utils/date";

const MINUTE_MS = 60_000;
const CHECK_INTERVAL_MS = 15_000;

function subscribe(onChange: () => void): () => void {
  const timer = setInterval(onChange, CHECK_INTERVAL_MS);
  // Timers pause in the background, so also check as soon as the app returns.
  const sub = AppState.addEventListener("change", (state) => {
    if (state === "active") onChange();
  });
  return () => {
    clearInterval(timer);
    sub.remove();
  };
}

function getCurrentMinute(): number {
  return Math.floor(Date.now() / MINUTE_MS);
}

/**
 * Current time, rounded to the minute, that re-renders the caller as it passes.
 * Reading `new Date()` during render is cached by React Compiler and goes stale.
 */
export function useCurrentTime(): Date {
  const minute = useSyncExternalStore(
    subscribe,
    getCurrentMinute,
    getCurrentMinute
  );
  return useMemo(() => new Date(minute * MINUTE_MS), [minute]);
}

export function useTodayKey(): string {
  return toLocalDateKey(useCurrentTime());
}
