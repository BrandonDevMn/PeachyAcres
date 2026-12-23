import type { Month } from "./types";

// The seasonal woodlands, docs/design/gathering.md. Shared with the frontend for names and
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

export type WoodlandId = (typeof WOODLANDS)[number]["id"] | "acornwhistle-woods";

/** GATHER-1: the one that's open, all year, with the user's name and picture. The seasonal ones above are closed: they're here for their finds, and for old pages (GATHER-7). */
export const WOODLAND = { id: "acornwhistle-woods", name: "Acornwhistle Woods", picture: "foraging" } as const;
export type Woodland = typeof WOODLAND;
