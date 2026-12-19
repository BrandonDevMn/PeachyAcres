import type { Month } from "./types";

// The seasonal woodlands, docs/specs/037-foraging.md. Shared with the frontend for names and
// pictures; the find rules live in src/game/foraging.ts. Lines and descriptions: drafts the user
// kept (2026-12-18).

export const WOODLANDS = [
  {
    id: "blossomwood-grove",
    month: "sprong",
    name: "Blossomwood Grove",
    line: "Blossoms, moss and magic mushrooms",
    about: "A blossoming woodland of pink petals, wildflowers, soft moss and magical mushrooms.",
    discovery: "fairy-truffle",
  },
  {
    id: "sizzleleaf-forest",
    month: "soomer",
    name: "Sizzleleaf Forest",
    line: "Oak shade, bees and sunbeams",
    about: "A dense oak forest buzzing with bees under warm golden sunlight.",
    discovery: "golden-honeycomb",
  },
  {
    id: "tumbletwig-woods",
    month: "fumble",
    name: "Tumbletwig Woods",
    line: "Orange leaves and acorns",
    about: "A golden woodland of orange leaves, fallen acorns and crunchy paths.",
    discovery: "royal-acorn",
  },
  {
    id: "shiverpine-forest",
    month: "winturr",
    name: "Shiverpine Forest",
    line: "Snowy pines and blue mushrooms",
    about: "A snowy pine forest with frozen branches and glowing blue mushrooms.",
    discovery: "frostcap-mushroom",
  },
] as const satisfies readonly { id: string; month: Month; name: string; line: string; about: string; discovery: string }[];

export type Woodland = (typeof WOODLANDS)[number];
export type WoodlandId = Woodland["id"];

/** The woodland open in a month. */
export function woodlandFor(month: Month): Woodland {
  return WOODLANDS.find((w) => w.month === month)!;
}
