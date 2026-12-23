import type { Month } from "./types";

// The seasonal ponds, docs/design/gathering.md. Shared with the frontend for names and
// pictures; the catch rules live in src/game/fishing.ts.

export const PONDS = [
  { id: "puddlewick-pond", month: "sprong", name: "Puddlewick Pond", line: "Spring rain and lily blossoms", fish: "bloom-bass" },
  { id: "sizzlewater-pond", month: "soomer", name: "Sizzlewater Pond", line: "Warm water under the summer sun", fish: "sunburn-trout" },
  { id: "tumbleleaf-pond", month: "fumble", name: "Tumbleleaf Pond", line: "Falling leaves on still water", fish: "pumpkin-perch" },
  { id: "shiverdeep-pond", month: "winturr", name: "Shiverdeep Pond", line: "A hole in the winter ice", fish: "frostbite-flounder" },
] as const satisfies readonly { id: string; month: Month; name: string; line: string; fish: string }[];

export type PondId = (typeof PONDS)[number]["id"] | "lazy-lure-pond";

/** GATHER-1: the one that's open, all year, with the user's name and picture. The seasonal ones above are closed: they're here for their finds, and for old pages (GATHER-7). */
export const POND = { id: "lazy-lure-pond", name: "Lazy Lure Pond", picture: "fishing" } as const;
export type Pond = typeof POND;
