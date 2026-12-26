import { STARTER_CLOTHES } from "../shared/avatar";
import { ITEMS, MEDAL_COLORS, type BagItemId, type InventoryItem, type ItemId, medalOf } from "../shared/items";

// Inventory rules, docs/design/items.md. Pure functions, no I/O.

/**
 * ITEM-3: what a new character's farm starts with: only clothes (AVATAR-27). Every tool is a free starter from its shop.
 */
export const STARTING_ITEMS: readonly InventoryItem[] = STARTER_CLOTHES.map((itemId) => ({ itemId, quantity: 1 }));

const ORDER: readonly string[] = ITEMS.map((item) => item.id);

export function isItemId(id: unknown): id is ItemId {
  return typeof id === "string" && ORDER.includes(id);
}

/** A known item or a community medal (docs/design/community.md). */
export function isBagItemId(id: unknown): id is BagItemId {
  return isItemId(id) || medalOf(id) !== null;
}

/** Where an item sorts: ITEMS order, then medals by colour (gold first) and tier. */
function rank(id: BagItemId): number {
  const medal = medalOf(id);
  return medal ? ORDER.length + MEDAL_COLORS.indexOf(medal.color) * 1_000_000 + medal.tier : ORDER.indexOf(id);
}

/**
 * Turns stored rows into what the player sees: known items only, quantity 1 or more, in the
 * list order (rule 5), then medals.
 */
export function inventoryView(rows: readonly { itemId: string; quantity: number }[]): InventoryItem[] {
  return rows
    .filter((r): r is InventoryItem => isBagItemId(r.itemId) && Number.isInteger(r.quantity) && r.quantity >= 1)
    .sort((a, b) => rank(a.itemId) - rank(b.itemId))
    .map(({ itemId, quantity }) => ({ itemId, quantity }));
}
