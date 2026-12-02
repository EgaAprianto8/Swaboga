import type { SwabogaWidgetSnapshot } from "./swaboga-daily-widget.types";

/**
 * Web/generic fallback for Home Screen Widget synchronization.
 * Native launcher widgets resolve to `.android.tsx` and `.ios.tsx`.
 */
export function isNativeWidgetSupported(): boolean {
  return false;
}

export function syncSwabogaWidgetSnapshot(
  _snapshot: SwabogaWidgetSnapshot
): boolean {
  return false;
}
