import { PRELOAD_IMAGES } from "../icons";

// docs/ux/design-system.md: load every icon (and scene, docs/design/gathering.md) in the background when the game starts, so
// pictures are already there when a screen opens instead of popping in.

/** How long the loading screen waits for icons at most (docs/ux/design-system.md DS-16). */
export const ICON_WAIT_MS = 1500;

/**
 * Starts loading every icon. The promise settles when all are ready (or failed), or after
 * ICON_WAIT_MS, whichever is first; it never rejects.
 */
export function preloadIcons(makeImage: () => HTMLImageElement = () => new Image()): Promise<void> {
  const ready = PRELOAD_IMAGES.map((src) => {
    const img = makeImage();
    img.decoding = "async";
    img.src = src;
    // decode() resolves once the picture can be drawn. Where it doesn't exist, don't wait.
    return typeof img.decode === "function" ? img.decode().catch(() => undefined) : Promise.resolve();
  });
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, ICON_WAIT_MS));
  return Promise.race([Promise.all(ready).then(() => undefined), timeout]);
}
