import type { Page } from "./menus";
import { readPhone, writePhone } from "./phoneStore";

// Offline mode, docs/ux/offline.md (OFF): what works with no connection, and who it's for.

/** OFF-1: the places that work without the server (Solitaire only tells it of a win, SOLI-18), in their tiles' order. */
export const OFFLINE_PLACES = ["solitaire", "dice", "life-counter", "library"] as const satisfies readonly Page[];
export type OfflinePlace = (typeof OFFLINE_PLACES)[number] | "library-topic";

export const isOfflinePlace = (page: Page): page is OfflinePlace => page === "library-topic" || (OFFLINE_PLACES as readonly Page[]).includes(page);

/** OFF-6: the farmer who played last on this phone. */
export interface LastFarmer {
  userName: string;
  iconId: string;
}
const KEY = "last-farmer";
export const lastFarmer = (): LastFarmer | null => {
  const last = readPhone<LastFarmer>(KEY);
  return typeof last?.userName === "string" && typeof last.iconId === "string" ? last : null;
};
export const rememberFarmer = (farmer: LastFarmer | null) => writePhone(KEY, farmer && { userName: farmer.userName, iconId: farmer.iconId });
