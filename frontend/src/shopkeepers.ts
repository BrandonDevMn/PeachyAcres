import { WALTER_WALL } from "./carpenter";
import { DAISY_GRAZER, GILL_NETTER, MARNIE_TRINKETT, type Merchant, PETUNIA_POTTS, ROCKY_RHODES } from "./merchants";

// Everyone who buys something, in the town's order (TOWN-1), and their words. The Bag sells to them (BAG-10).

export type ShopId = Merchant["id"];
export const SHOPKEEPERS: Record<ShopId, Merchant> = { gill: GILL_NETTER, rocky: ROCKY_RHODES, petunia: PETUNIA_POTTS, marnie: MARNIE_TRINKETT, walter: WALTER_WALL, daisy: DAISY_GRAZER };
export const SHOP_IDS = Object.keys(SHOPKEEPERS) as ShopId[];
/** "Gill", for a button or a chip. */
export const firstName = (id: ShopId): string => SHOPKEEPERS[id].name.split(" ")[0]!;
