import type { Month } from "./types";

// The crops, docs/specs/029-farming.md. Each grows only in its own month; Winturr has none.
// Shared with the frontend for names and descriptions; the growing rules live in
// src/game/farming.ts.

export const CROPS = [
  { id: "strawberry", month: "sprong", name: "Strawberries", seed: "strawberry-seeds", about: "Sweet, juicy berries that thrive in the spring rain." },
  { id: "peach", month: "soomer", name: "Peaches", seed: "peach-seeds", about: "Golden, sun-ripened peaches. The signature crop of Peachy Acres." },
  { id: "pumpkin", month: "fumble", name: "Pumpkins", seed: "pumpkin-seeds", about: "Big, plump orange pumpkins perfect for harvest season." },
] as const satisfies readonly { id: string; month: Month; name: string; seed: string; about: string }[];

export type Crop = (typeof CROPS)[number];
export type CropId = Crop["id"];

/** What Winturr says instead of a crop. */
export const WINTURR_ABOUT = "The ground freezes, and farmland becomes dormant.";

/** The crop that grows in a month, or null (Winturr). */
export function cropFor(month: Month): Crop | null {
  return CROPS.find((c) => c.month === month) ?? null;
}

export function cropById(id: string): Crop | null {
  return CROPS.find((c) => c.id === id) ?? null;
}
