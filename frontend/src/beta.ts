import type { Page } from "./menus";

// What isn't finished yet, docs/ux/misc.md (MISC-17, MISC-18): shown only with "Beta features" on in Settings. It only
// hides; the server knows nothing of it. A finished feature leaves this list.

export const BETA: readonly Page[] = ["delving"];

/** Whether a page shows, with Beta features on or off. */
export const shows = (page: Page, beta: boolean): boolean => beta || !BETA.includes(page);
