import { balance } from "./balance";
import { FISH_BY_RARITY } from "./fish";
import type { ItemId } from "./items";

// What an alchemy stand brews, docs/design/alchemy.md (ALCH-3). The numbers are balance.alchemy. A brew is named by what it makes.

export type PotionId = keyof typeof balance.alchemy.recipes;

export const POTIONS = Object.keys(balance.alchemy.recipes) as PotionId[];

/** This, if a stand brews it, or null. */
export const potionOf = (id: unknown): PotionId | null => POTIONS.find((p) => p === id) ?? null;

/** ALCH-3: the Trout in a recipe can be any Common fish, as in the kitchen (COOK-2). */
export const BREW_SWAP: { item: ItemId; for: readonly ItemId[] } = { item: "trout", for: FISH_BY_RARITY.common };

/** Everything a brew takes with this fish in it, as a cost; null for something that can't go in. */
export function potionNeeds(id: PotionId, fish: unknown = BREW_SWAP.item): Partial<Record<ItemId, number>> | null {
  if (!(BREW_SWAP.for as readonly unknown[]).includes(fish)) return null;
  const { [BREW_SWAP.item as "trout"]: n, ...rest } = balance.alchemy.recipes[id];
  return { ...rest, [fish as ItemId]: n };
}
