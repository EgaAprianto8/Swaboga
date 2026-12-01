import type { SwabogaWidgetSnapshot } from "./swaboga-daily-widget.types";

/**
 * Web/generic fallback for Home Screen Widget synchronization.
 * Native launcher widgets require an Android/iOS native build (prebuild or EAS Build).
 */
export function isNativeWidgetSupported(): boolean {
  return false;
}

export function syncSwabogaWidgetSnapshot(
  _snapshot: SwabogaWidgetSnapshot
): boolean {
  return false;
}
