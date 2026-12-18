import type { ItemId } from "../shared/items";

// The town's buyers, docs/specs/023-gill-mcreel.md and 026-rocky-mcpebble.md. Pure: no I/O.
// What each pays per item, in Gold. The server's prices are the only ones.

export const MERCHANTS = {
  gill: {
    trout: 5,
    "bloom-bass": 20,
    "sunburn-trout": 20,
    "pumpkin-perch": 20,
    "frostbite-flounder": 20,
  },
  rocky: {
    stone: 2,
    bloomstone: 50,
    "sunburst-ruby": 50,
    amberleaf: 50,
    "frost-sapphire": 50,
  },
} as const satisfies Record<string, Partial<Record<ItemId, number>>>;

export type MerchantId = keyof typeof MERCHANTS;

/**
 * What each merchant sells, and for how much (spec 027). Only starter tools for now: free, and
 * only to a player who doesn't have one. Better tools come later.
 */
export const STOCK = {
  gill: { "fishing-pole": 0 },
  rocky: { pickaxe: 0 },
} as const satisfies Record<MerchantId, Partial<Record<ItemId, number>>>;

/** A merchant's selling price for an item, or null if they don't sell it. */
export function stockPrice(merchant: MerchantId, itemId: unknown): number | null {
  const stock: Partial<Record<string, number>> = STOCK[merchant];
  return typeof itemId === "string" && Object.hasOwn(stock, itemId) ? stock[itemId]! : null;
}

/** A merchant's price for an item, or null if they don't buy it. */
export function priceAt(merchant: MerchantId, itemId: unknown): number | null {
  const prices: Partial<Record<string, number>> = MERCHANTS[merchant];
  return typeof itemId === "string" && Object.hasOwn(prices, itemId) ? prices[itemId]! : null;
}

/** A sale's quantity must be a whole number of 1 or more. */
export function isSaleQuantity(quantity: unknown): quantity is number {
  return typeof quantity === "number" && Number.isInteger(quantity) && quantity >= 1;
}
