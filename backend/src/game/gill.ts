import type { ItemId } from "../shared/items";

// Gill McReel buys fish, docs/specs/023-gill-mcreel.md. Pure: no I/O.

/** What Gill pays per fish, in Gold (rule 3). The server's prices are the only ones. */
export const GILL_PRICES: Partial<Record<ItemId, number>> = {
  trout: 5,
  "bloom-bass": 20,
  "sunburn-trout": 20,
  "pumpkin-perch": 20,
  "frostbite-flounder": 20,
};

/** Gill's price for an item, or null if he doesn't buy it. */
export function gillPrice(itemId: unknown): number | null {
  return typeof itemId === "string" && Object.hasOwn(GILL_PRICES, itemId) ? GILL_PRICES[itemId as ItemId]! : null;
}

/** A sale's quantity must be a whole number of 1 or more. */
export function isSaleQuantity(quantity: unknown): quantity is number {
  return typeof quantity === "number" && Number.isInteger(quantity) && quantity >= 1;
}
