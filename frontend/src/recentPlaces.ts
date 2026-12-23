import { readPhone, writePhone } from "./phoneStore";

// SHELL-18: the last places a farmer opened, by the launcher tile's id, newest first. Kept on this phone.

const KEEP = 4;
const key = (farmer: string) => `recent-places-${farmer}`;

export const recentPlaces = (farmer: string): string[] => {
  const kept = readPhone<unknown>(key(farmer));
  return Array.isArray(kept) ? kept.filter((id): id is string => typeof id === "string").slice(0, KEEP) : [];
};

/** Puts a place first; the answer is the new list. */
export function openedPlace(farmer: string, id: string): string[] {
  const next = [id, ...recentPlaces(farmer).filter((x) => x !== id)].slice(0, KEEP);
  writePhone(key(farmer), next);
  return next;
}

export const forgetPlaces = (farmer: string) => writePhone(key(farmer), null);

/** The farmer has a new name: their places go with them. */
export function renamePlaces(from: string, to: string): void {
  if (from === to) return;
  writePhone(key(to), recentPlaces(from));
  forgetPlaces(from);
}
