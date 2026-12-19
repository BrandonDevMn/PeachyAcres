import { cropFor } from "../shared/crops";
import type { ItemId } from "../shared/items";
import type { Month } from "../shared/types";

// The town's buyers, docs/specs/023-gill-mcreel.md, 026-rocky-mcpebble.md and
// 030-petunia-mcsprout.md. Pure: no I/O.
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
  petunia: {
    strawberry: 40,
    peach: 40,
    pumpkin: 40,
  },
  // Spec 038.
  timber: {
    "oak-wood": 2,
    "fairy-truffle": 50,
    "golden-honeycomb": 50,
    "royal-acorn": 50,
    "frostcap-mushroom": 50,
  },
  // Spec 040: battle keepsakes.
  marnie: {
    bone: 15,
    "serpent-scale": 15,
    "tuft-of-fur": 15,
  },
  // Spec 048: Daisy McMoo buys milk (20 Gold is Claude's pick, "for now").
  daisy: {
    milk: 20,
    egg: 10, // spec 050
  },
} as const satisfies Record<string, Partial<Record<ItemId, number>>>;

export type MerchantId = keyof typeof MERCHANTS;

/** Starter tools: free, and only to a player who has none (spec 027). */
export const STARTERS = { gill: "fishing-pole", rocky: "pickaxe", petunia: "watering-can", timber: "axe", marnie: "sword", daisy: "milk-pail" } as const satisfies Record<MerchantId, ItemId>;

/** What a seed costs at Petunia's (spec 030). */
export const SEED_PRICE = 10;
/** What feed costs at Daisy's (spec 048). */
export const FEED_PRICE = 1;

/**
 * What a merchant sells this month, and for how much: their free starter tool (spec 027), and at
 * Petunia's this season's seeds (spec 030; none in Winturr).
 */
export function stockFor(merchant: MerchantId, month: Month): { itemId: ItemId; price: number }[] {
  // Every shop has a free starter (spec 041: Marnie's is the Sword).
  const stock: { itemId: ItemId; price: number }[] = [{ itemId: STARTERS[merchant], price: 0 }];
  const crop = merchant === "petunia" ? cropFor(month) : null;
  if (crop) stock.push({ itemId: crop.seed, price: SEED_PRICE });
  if (merchant === "daisy") stock.push({ itemId: "feed", price: FEED_PRICE });
  return stock;
}

/** A merchant's selling price for an item this month, or null if they don't sell it. */
export function stockPrice(merchant: MerchantId, itemId: unknown, month: Month): number | null {
  return stockFor(merchant, month).find((s) => s.itemId === itemId)?.price ?? null;
}

/** A purchase's quantity: 1 to 99 (spec 030). */
export function isPurchaseQuantity(quantity: unknown): quantity is number {
  return typeof quantity === "number" && Number.isInteger(quantity) && quantity >= 1 && quantity <= 99;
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
