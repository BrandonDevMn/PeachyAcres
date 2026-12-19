import { ITEMS, type InventoryItem, type ItemId } from "../shared/items";

// Inventory rules, docs/specs/008-inventory.md. Pure functions, no I/O.

/**
 * What a new character's farm starts with (rule 1): nothing, since spec 041. Every tool is a free
 * starter from its shop. (It was 10 Gold, a Fishing pole and, from spec 025, a Pickaxe.)
 */
export const STARTING_ITEMS: readonly InventoryItem[] = [];

const ORDER: readonly string[] = ITEMS.map((item) => item.id);

export function isItemId(id: unknown): id is ItemId {
  return typeof id === "string" && ORDER.includes(id);
}

/**
 * Turns stored rows into what the player sees: known items only, quantity 1 or more, in the
 * list order (rule 5).
 */
export function inventoryView(rows: readonly { itemId: string; quantity: number }[]): InventoryItem[] {
  return rows
    .filter((r): r is InventoryItem => isItemId(r.itemId) && Number.isInteger(r.quantity) && r.quantity >= 1)
    .sort((a, b) => ORDER.indexOf(a.itemId) - ORDER.indexOf(b.itemId))
    .map(({ itemId, quantity }) => ({ itemId, quantity }));
}
