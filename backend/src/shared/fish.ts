import type { ItemId } from "./items";

// Every fish, docs/design/fishing.md (FISH-3) and aquarium.md (AQUA-3): the Bag's Fish category, and what can go in the
// aquarium. A new fish goes in this list under its rarity, with what Gill pays in balance.ts, and nothing else is needed.
// Its picture is a side view facing right (docs/ux/art.md).

/** FISH-3: commonest first. */
export const RARITIES = ["common", "uncommon", "rare", "epic", "legendary", "mythic"] as const;
export type Rarity = (typeof RARITIES)[number];

/** FISH-2, FISH-6: what a catch of each rarity can be, each as likely as the others. The names are Claude's, at the user's request. */
export const FISH_BY_RARITY = {
  common: ["trout", "puddle-perch"],
  uncommon: ["clover-carp", "buttermilk-catfish"],
  rare: ["honeycomb-bream", "bluebell-betta"],
  epic: ["thunder-pike", "lanternfin"],
  legendary: ["golden-peach-koi", "moonlit-sturgeon"],
  mythic: ["starfall-dragonfish", "aurora-ray"],
} as const satisfies Record<Rarity, readonly ItemId[]>;
export type CatchableFish = (typeof FISH_BY_RARITY)[Rarity][number];

/** FISH-7: can't be caught for now, and have no rarity. */
const SEASONAL_FISH = ["bloom-bass", "sunburn-trout", "pumpkin-perch", "frostbite-flounder"] as const satisfies readonly ItemId[];

export type FishId = CatchableFish | (typeof SEASONAL_FISH)[number];
export const FISH: readonly FishId[] = [...RARITIES.flatMap((r) => FISH_BY_RARITY[r] as readonly CatchableFish[]), ...SEASONAL_FISH];

export const isFish = (id: unknown): id is FishId => (FISH as readonly unknown[]).includes(id);

/** A fish's rarity, or null for a seasonal fish and anything that isn't one. */
export const rarityOf = (id: unknown): Rarity | null => RARITIES.find((r) => (FISH_BY_RARITY[r] as readonly unknown[]).includes(id)) ?? null;
