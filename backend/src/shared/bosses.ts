import { balance } from "./balance";
import type { ItemId } from "./items";

// The mine's bosses, docs/design/mine-bosses.md. Shared with the frontend for who they are and where; the server decides.
// Names and items are the user's (2026-12-23). Their stages and stats are balance.bosses.

export type BossId = keyof typeof balance.bosses;

/** BOSS-1: in the order they're met. */
export const BOSSES = [
  { id: "hissy-fitz", name: "Hissy Fitz", drop: "shed-snakeskin" },
  { id: "rusty-hinges", name: "Rusty Hinges", drop: "iron-heart" },
  { id: "scorchibald", name: "Scorchibald", drop: "ember-scale" },
  { id: "seymour-lots", name: "Seymour Lots", drop: "diamond-monocle" },
  { id: "sir-mortimer-gloom", name: "Sir Mortimer Gloom", drop: "cracked-helm" },
  { id: "count-snackula", name: "Count Snackula", drop: "velvet-cape" },
  { id: "tara-rasque", name: "Tara Rasque", drop: "spiked-shell" },
  { id: "lichard", name: "Lichard", drop: "cursed-crown" },
] as const satisfies readonly { id: BossId; name: string; drop: ItemId }[];
export type Boss = (typeof BOSSES)[number];

/** The boss with this id, or null for a monster or anything else. */
export const bossOf = (id: unknown): Boss | null => BOSSES.find((b) => b.id === id) ?? null;
/** The boss on a stage of the mine, or null. */
export const bossAt = (stage: number): Boss | null => BOSSES.find((b) => balance.bosses[b.id].stage === stage) ?? null;
