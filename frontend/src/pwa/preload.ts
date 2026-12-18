import { ALL_ICONS } from "../icons";

// Spec 014 rule 1: load every icon in the background when the game starts (33 small files), so
// pictures are already there when a screen opens instead of popping in.

/** How long the loading screen waits for icons at most (spec 014 rule 7). */
export const ICON_WAIT_MS = 1500;

/**
 * Starts loading every icon. The promise settles when all are ready (or failed), or after
 * ICON_WAIT_MS, whichever is first; it never rejects.
 */
export function preloadIcons(makeImage: () => HTMLImageElement = () => new Image()): Promise<void> {
  const ready = ALL_ICONS.map((id) => {
    const img = makeImage();
    img.decoding = "async";
    img.src = `/icons/${id}.png`;
    // decode() resolves once the picture can be drawn. Where it doesn't exist, don't wait.
    return typeof img.decode === "function" ? img.decode().catch(() => undefined) : Promise.resolve();
  });
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, ICON_WAIT_MS));
  return Promise.race([Promise.all(ready).then(() => undefined), timeout]);
}
