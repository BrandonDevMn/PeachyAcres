import type { Month } from "./types";

// The crops, docs/design/farming.md. Each season has its own; coffee and thistles grow in all but Winturr, which has none.
// Shared with the frontend for names and descriptions; the growing rules live in
// src/game/farming.ts.

export const CROPS = [
  { id: "strawberry", months: ["sprong"], name: "Strawberries", seed: "strawberry-seeds", about: "Sweet, juicy berries that thrive in the spring rain." },
  { id: "peach", months: ["soomer"], name: "Peaches", seed: "peach-seeds", about: "Golden, sun-ripened peaches. The signature crop of Peachy Acres." },
  { id: "pumpkin", months: ["fumble"], name: "Pumpkins", seed: "pumpkin-seeds", about: "Big, plump orange pumpkins perfect for harvest season." },
  { id: "coffee-beans", months: ["sprong", "soomer", "fumble"], name: "Coffee Beans", seed: "coffee-seeds", about: "Grows in every season but Winter. Brew the beans in your kitchen." },
  { id: "thistle", months: ["sprong", "soomer", "fumble"], name: "Thistles", seed: "thistle-seeds", about: "Grows in every season but Winter. Turns Milk into Cheese in your creamery." },
] as const satisfies readonly { id: string; months: readonly Month[]; name: string; seed: string; about: string }[];

export type Crop = (typeof CROPS)[number];
export type CropId = Crop["id"];

/** What Winturr says instead of a crop. */
export const WINTURR_ABOUT = "The ground freezes, and farmland becomes dormant.";

/** Does this crop grow in a month? */
export const growsIn = (crop: Crop, month: Month): boolean => (crop.months as readonly Month[]).includes(month);

/** FARM-1: everything that grows in a month, the season's own crop first; none in Winturr. */
export const cropsFor = (month: Month): Crop[] => CROPS.filter((c) => growsIn(c, month));

/** The season's own crop, or null (Winturr). */
export const cropFor = (month: Month): Crop | null => cropsFor(month)[0] ?? null;

/** "Strawberries, Coffee Beans and Thistles", or null when nothing grows. */
export const cropNames = (month: Month): string | null => cropsFor(month).map((c) => c.name).join(", ").replace(/, ([^,]*)$/, " and $1") || null;

export function cropById(id: string): Crop | null {
  return CROPS.find((c) => c.id === id) ?? null;
}
