import { balance } from "../shared/balance";
import { cropsFor } from "../shared/crops";
import type { ItemId } from "../shared/items";
import type { BuyerId } from "../shared/selling";
import { toolsOf } from "../shared/tools";
import type { Month } from "../shared/types";

// The town's shops, docs/design/town.md. Pure: no I/O. The numbers are balance.shops.

/** What each pays per item, in Peachies. The server's prices are the only ones. Taylor and Brewce only buy here: what they sell is their own. */
export const MERCHANTS = balance.shops.buys satisfies Record<BuyerId, Partial<Record<ItemId, number>>>;
export type MerchantId = Exclude<BuyerId, "taylor" | "brewce">;

/** The Trusty tools: free, and only to a player who hasn't got theirs (TOWN-4). */
export const STARTERS = { gill: "fishing-pole", rocky: "pickaxe", petunia: "watering-can", walter: "axe", marnie: "sword", daisy: "milk-pail" } as const satisfies Record<MerchantId, ItemId>;

/** What a seed costs at Petunia's (docs/design/town.md). */
export const SEED_PRICE = balance.shops.seedPrice;
/** What feed costs at Daisy's (docs/design/animals.md). */
export const FEED_PRICE = balance.shops.feedPrice;

/**
 * What a merchant sells this month, and for how much: their free starter tool (docs/design/town.md), and at
 * Petunia's this season's seeds (docs/design/town.md; none in Winturr).
 */
export function stockFor(merchant: MerchantId, month: Month): { itemId: ItemId; price: number }[] {
  // Every shop has a free starter (docs/design/town.md: Marnie's is the Sword).
  const stock: { itemId: ItemId; price: number }[] = [{ itemId: STARTERS[merchant], price: 0 }];
  // TOWN-7: the better tier with a price, whatever the player has.
  for (const tool of toolsOf(STARTERS[merchant]).slice(1)) if (tool.price !== null) stock.push({ itemId: tool.itemId, price: tool.price });
  // TOWN-7: Marnie has Iron Armor too.
  if (merchant === "marnie") for (const armor of toolsOf("armor")) if (armor.price !== null) stock.push({ itemId: armor.itemId, price: armor.price });
  if (merchant === "petunia") for (const crop of cropsFor(month)) stock.push({ itemId: crop.seed, price: SEED_PRICE });
  if (merchant === "daisy") stock.push({ itemId: "feed", price: FEED_PRICE });
  return stock;
}

/** A merchant's selling price for an item this month, or null if they don't sell it. */
export function stockPrice(merchant: MerchantId, itemId: unknown, month: Month): number | null {
  return stockFor(merchant, month).find((s) => s.itemId === itemId)?.price ?? null;
}

/** A purchase's quantity: 1 to 99 (docs/design/town.md). */
export function isPurchaseQuantity(quantity: unknown): quantity is number {
  return typeof quantity === "number" && Number.isInteger(quantity) && quantity >= 1 && quantity <= balance.shops.maxPurchase;
}

/** A merchant's price for an item, or null if they don't buy it. */
export function priceAt(merchant: BuyerId, itemId: unknown): number | null {
  const prices: Partial<Record<string, number>> = MERCHANTS[merchant];
  return typeof itemId === "string" && Object.hasOwn(prices, itemId) ? prices[itemId]! : null;
}

/** A sale's quantity must be a whole number of 1 or more. */
export function isSaleQuantity(quantity: unknown): quantity is number {
  return typeof quantity === "number" && Number.isInteger(quantity) && quantity >= 1;
}
