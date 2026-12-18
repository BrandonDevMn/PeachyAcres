// Helpers for the install gate. See docs/specs/001-mobile-pwa.md, "PWA-only gate".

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

/** The local dev server. The live site has no bypass. */
export function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

/** A phone is a touch screen whose short side is 600 points or less, upright or sideways. */
export const PHONE_QUERY = "(pointer: coarse) and ((max-width: 600px) or (max-height: 600px))";

export function shouldShowInstallGate(input: {
  isPhone: boolean;
  standalone: boolean;
  hostname: string;
}): boolean {
  return input.isPhone && !input.standalone && !isLocalHost(input.hostname);
}
