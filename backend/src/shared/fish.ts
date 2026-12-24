import type { ItemId } from "./items";

// Every fish, docs/design/aquarium.md (AQUA-3): the Bag's Fish category, and what can go in the aquarium. A new
// fish goes in this list and nothing else is needed for either. Its picture is a side view facing right (docs/ux/art.md).

export const FISH = ["trout", "bloom-bass", "sunburn-trout", "pumpkin-perch", "frostbite-flounder"] as const satisfies readonly ItemId[];
export type FishId = (typeof FISH)[number];

export const isFish = (id: unknown): id is FishId => (FISH as readonly unknown[]).includes(id);
