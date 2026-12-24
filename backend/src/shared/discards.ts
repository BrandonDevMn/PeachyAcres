import { balance } from "./balance";
import { type BagItemId, medalOf } from "./items";

// Throwing away, docs/design/items.md (ITEM-7): what no shop buys, except Peachies and medals.

export const canThrowAway = (id: BagItemId): boolean => id !== "gold" && medalOf(id) === null && !Object.values(balance.shops.buys).some((buys) => id in buys);
