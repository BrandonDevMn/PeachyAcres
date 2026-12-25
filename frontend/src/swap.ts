import type { InventoryItem, ItemId } from "@shared/items";

// A recipe with a choice in it (COOK-2, ALCH-3): any Common fish stands in for the Trout. Which ones the player has, and the recipe with one of them.

export interface Swappable {
  needs: Partial<Record<ItemId, number>>;
  /** `item` in `needs` can be any one of these instead. */
  swap?: { item: ItemId; for: readonly ItemId[] };
}
const have = (items: readonly InventoryItem[], id: string) => items.find((i) => i.itemId === id)?.quantity ?? 0;

/** The choices in the Bag, most first. */
export const choicesOf = (r: Swappable, items: readonly InventoryItem[]): ItemId[] => (r.swap?.for ?? []).filter((id) => have(items, id) > 0).sort((a, b) => have(items, b) - have(items, a));

/** What goes in: the player's pick, or the one they have most of. */
export const pickOf = (r: Swappable, items: readonly InventoryItem[], picked?: ItemId | null): ItemId | undefined => {
  const choices = choicesOf(r, items);
  return picked && choices.includes(picked) ? picked : (choices[0] ?? r.swap?.item);
};

/** The recipe with that in it. */
export const using = <R extends Swappable>(r: R, pick: ItemId | undefined): R =>
  r.swap && pick ? { ...r, needs: Object.fromEntries(Object.entries(r.needs).map(([id, n]) => [id === r.swap!.item ? pick : id, n])) } : r;
