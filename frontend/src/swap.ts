import type { InventoryItem, ItemId } from "@shared/items";
import { isWood } from "@shared/swaps";

// A recipe with a choice in it (COOK-2, ALCH-3, CRAFT-9, MAGIC-11): any Common fish stands in for the Trout, and any wood for the Oak. Which ones the player has, and the recipe with one of them.

export interface Swappable {
  needs: Partial<Record<ItemId, number>>;
  /** `item` in `needs` can be any one of these instead. */
  swap?: { item: ItemId; for: readonly ItemId[]; mix?: true };
}
const have = (items: readonly InventoryItem[], id: string) => items.find((i) => i.itemId === id)?.quantity ?? 0;

/** The choices in the Bag, most first. CRAFTUI-8: woods stay as they open, so the commonest goes first and nobody saws Cherry by accident. */
export const choicesOf = (r: Swappable, items: readonly InventoryItem[]): ItemId[] => {
  const own = (r.swap?.for ?? []).filter((id) => have(items, id) > 0);
  return isWood(r.swap?.item) ? own : own.sort((a, b) => have(items, b) - have(items, a));
};

/** How many there are of something in the recipe: of all that can stand in for it, when they can be mixed (MAGIC-11). */
export const haveFor = (r: Swappable, items: readonly InventoryItem[], id: ItemId): number => (r.swap?.mix && id === r.swap.item ? r.swap.for.reduce((all, one) => all + have(items, one), 0) : have(items, id));

/** MAGIC-11: how many of each go in, from what the player has most of; null when there aren't enough or nothing is mixed. */
export function mixOf(r: Swappable, items: readonly InventoryItem[]): Partial<Record<ItemId, number>> | null {
  if (!r.swap?.mix) return null;
  let left = r.needs[r.swap.item]!;
  const mix: Partial<Record<ItemId, number>> = {};
  for (const id of choicesOf(r, items)) {
    if (left === 0) break;
    mix[id] = Math.min(left, have(items, id));
    left -= mix[id];
  }
  return left ? null : mix;
}

/** What goes in: the player's pick, or the one they have most of. */
export const pickOf = (r: Swappable, items: readonly InventoryItem[], picked?: ItemId | null): ItemId | undefined => {
  const choices = choicesOf(r, items);
  return picked && choices.includes(picked) ? picked : (choices[0] ?? r.swap?.item);
};

/** The recipe with that in it. */
export const using = <R extends Swappable>(r: R, pick: ItemId | undefined): R =>
  r.swap && !r.swap.mix && pick ? { ...r, needs: Object.fromEntries(Object.entries(r.needs).map(([id, n]) => [id === r.swap!.item ? pick : id, n])) } : r;
