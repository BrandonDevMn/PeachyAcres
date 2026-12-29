import type { BuyerId } from "@shared/selling";
import { BREWCE } from "./brewce";
import { TAYLOR } from "./taylor";
import { WALTER_WALL } from "./carpenter";
import { DAISY_GRAZER, GILL_NETTER, MARNIE_TRINKETT, type Merchant, PETUNIA_POTTS, ROCKY_RHODES } from "./merchants";

// Everyone who buys something, in the town's order (TOWN-1), and their words. The Bag sells to them (BAG-10).
// Taylor and Brewce have no words for buying yet, so there's only a plain fact for theirs.

export type ShopId = Merchant["id"];
export const SHOPKEEPERS: Record<ShopId, Merchant> = { gill: GILL_NETTER, rocky: ROCKY_RHODES, petunia: PETUNIA_POTTS, marnie: MARNIE_TRINKETT, walter: WALTER_WALL, daisy: DAISY_GRAZER };
export const SHOP_IDS = Object.keys(SHOPKEEPERS) as ShopId[];

/** What the Bag needs of someone it sells to. */
export type Buyer = Pick<Merchant, "name" | "portrait" | "empty" | "listLabel"> & { catchphrase?: string };
const { gill, rocky, petunia, marnie, walter, daisy } = SHOPKEEPERS;
export const BUYERS: Record<BuyerId, Buyer> = {
  gill, rocky, petunia, marnie, walter,
  brewce: { name: BREWCE.name, portrait: "brewce", empty: "You have nothing Brewce buys.", listLabel: "Your potions, scrolls and runes" },
  daisy,
  taylor: { name: TAYLOR.name, portrait: "taylor", empty: "You have nothing Taylor buys.", listLabel: "Your clothes" },
};
export const BUYER_IDS = Object.keys(BUYERS) as BuyerId[];
/** "Gill", for a button or a chip. */
export const firstName = (id: BuyerId): string => BUYERS[id].name.split(" ")[0]!;
