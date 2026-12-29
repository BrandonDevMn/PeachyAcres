import { balance } from "./balance";
import type { BagItemId } from "./items";
import type { OwnedTool, Tool } from "./tools";

// Selling, docs/design/town.md (TOWN-2, TOWN-10, TOWN-11). The server decides a sale; the Bag shows the same sums.

/** Everyone in town who buys something. */
export type BuyerId = keyof typeof balance.shops.buys;
const BUYS = balance.shops.buys as Record<BuyerId, Partial<Record<string, number>>>;

/** Who buys an item, or null when nobody does. Nobody shares one with another. */
export const buyerOf = (id: BagItemId): BuyerId | null => (Object.keys(BUYS) as BuyerId[]).find((who) => Object.hasOwn(BUYS[who], id)) ?? null;

/** What they pay for one, a new one if it's a tool; null when nobody buys it. */
export const priceOf = (id: BagItemId): number | null => {
  const who = buyerOf(id);
  return who && BUYS[who][id]!;
};

/** TOWN-11: a worn tool pays for the uses it has left. `info` is the tool as it is, with its enchantment. */
export const toolPrice = (price: number, tool: Pick<OwnedTool, "usesLeft">, info: Pick<Tool, "durability">): number => Math.max(1, Math.floor((price * tool.usesLeft) / info.durability));
