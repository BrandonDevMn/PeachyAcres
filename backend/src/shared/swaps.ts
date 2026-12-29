import { FISH_BY_RARITY } from "./fish";
import type { ItemId } from "./items";
import { runeKind, runeOf } from "./magic";

// Recipes with a choice in them: CRAFT-9, COOK-2, ALCH-3, MAGIC-11.

/** CRAFT-9: every wood, in the order they open. */
export const WOODS = ["oak-wood", "maple-wood", "willow-wood", "cherry-wood"] as const satisfies readonly ItemId[];
export const isWood = (id: unknown): boolean => (WOODS as readonly unknown[]).includes(id);

export interface Swap {
  /** `item` in the recipe can be any one of these instead, itself among them. */
  item: ItemId;
  for: ItemId[];
  /** Several of them together will do, as long as there are enough in all. */
  mix?: true;
}
/** What stands in for something in what makes this, or null. */
export function swapOf(makes: unknown): Swap | null {
  if (makes === "wood-planks") return { item: "oak-wood", for: [...WOODS] };
  const rune = runeOf(makes);
  if (rune) return runeKind(rune) === "water" ? { item: "trout", for: [...FISH_BY_RARITY.common], mix: true } : null;
  return makes === "cooked-fish" || makes === "health-potion" ? { item: "trout", for: [...FISH_BY_RARITY.common] } : null;
}
/** "wood", "Common fish": any of them, in a sentence. */
export const swapName = (swap: { item: ItemId }): string => (isWood(swap.item) ? "wood" : "Common fish");
