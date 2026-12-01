/**
 * Safely returns to the previous screen or falls back to the home tab when
 * opened directly (e.g. via Web browser reload or deep link without stack history).
 */
export function goBackOrHome(router: {
  canGoBack: () => boolean;
  back: () => void;
  replace: (href: "/") => void;
}): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace("/");
  }
}
