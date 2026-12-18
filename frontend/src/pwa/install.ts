// Helpers for the "Add to Home Screen" hint. See docs/specs/001-mobile-pwa.md, rule 9 and AC-7.

const DISMISSED_KEY = "peachy.installHintDismissed";

export function isIos(userAgent: string): boolean {
  return /iPhone|iPad|iPod/.test(userAgent);
}

/** True when the game was opened from the Home Screen icon rather than a browser tab. */
export function isStandalone(): boolean {
  const byDisplayMode =
    typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches;
  const bySafari = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return byDisplayMode || bySafari;
}

export function isInstallHintDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissInstallHint(): void {
  try {
    window.localStorage.setItem(DISMISSED_KEY, "1");
  } catch {
    // Storage can be blocked. The hint will simply show again next time.
  }
}
