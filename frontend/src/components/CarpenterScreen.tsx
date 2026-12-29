import type { InventoryItem } from "@shared/items";
import type { BarnsResponse, CoopsResponse } from "@shared/types";
import { buildAquarium, buildBarn, buildBonfire, buildCoop, buildCreamery, buildKennel, buildKitchen, buildSmelter, buildWorkbench, getBarns, getCoops, getCreameries, getDogs, getKitchen, getSmelters, getAquarium, getBonfire, getWorkbench } from "../api";
import { DOGS_SAY } from "../dogs";
import { AQUARIUM_BUILT, BONFIRE_BUILT, CREAMERY_BUILT, KITCHEN_BUILT, SMELTER_BUILT, WALTER_SAYS, WALTER_WALL, WORKBENCH_BUILT } from "../carpenter";
import { menuIcon } from "../icons";
import { remember } from "../known";
import { BARNS, COOPS } from "./BarnsScreen";
import { type Build, useBuilds } from "./Builds";
import MerchantScreen from "./MerchantScreen";
import type { Toast } from "./Toasts";

// Walter Wall's shop (docs/design/town.md): his axes and what he buys, like any shop, and under the
// axes the workbench (crafting.md), kitchen (kitchen.md), smelters (smelters.md), creameries (creameries.md), barns, coops (animals.md), kennels (dogs.md), the aquarium (aquarium.md) and the bonfire (bonfire.md), as rows (Builds.tsx).

/** The things Walter builds, from some of the same few things. What each read says is remembered, so the launcher shows a new one at once (SHELL-17). */
const BUILDS: readonly Build[] = [
  { Single: "Workbench", once: true, about: "Make your own tools at your farm", icon: menuIcon("workbench"), built: WORKBENCH_BUILT, read: async () => { const w = remember("workbench", await getWorkbench()); return { owned: w.built ? 1 : 0, next: w.cost }; }, build: buildWorkbench },
  { Single: "Kitchen", once: true, about: "Cook food that gives health and energy", icon: menuIcon("kitchen"), built: KITCHEN_BUILT, read: async () => { const k = remember("kitchen", await getKitchen()); return { owned: k.built ? 1 : 0, next: k.cost }; }, build: buildKitchen },
  { Single: "Smelter", about: "Turns ore into ingots, or planks into Coal, overnight", icon: menuIcon("smelters"), built: SMELTER_BUILT, read: async () => { const s = remember("smelters", await getSmelters()); return { owned: s.smelters.length, next: s.nextCost }; }, build: buildSmelter },
  { Single: "Creamery", about: "Turns Milk into Mayonnaise, Cheese or Yogurt, overnight", icon: menuIcon("creamery"), built: CREAMERY_BUILT, read: async () => { const c = remember("creameries", await getCreameries()); return { owned: c.creameries.length, next: c.nextCost }; }, build: buildCreamery },
  { Single: "Barn", about: "4 stalls and a feeding trough", icon: menuIcon("barns"), built: WALTER_SAYS.built, read: async () => { const b: BarnsResponse = await getBarns(); BARNS.normalize(b); return { owned: b.barns.length, next: b.nextCost }; }, build: buildBarn },
  { Single: "Coop", about: "4 nest boxes and a feeding trough", icon: menuIcon("coops"), built: WALTER_SAYS.built, read: async () => { const c: CoopsResponse = await getCoops(); COOPS.normalize(c); return { owned: c.coops.length, next: c.nextCost }; }, build: buildCoop },
  // docs/design/dogs.md: Walter's words are the user's.
  { Single: "Kennel", about: "4 dogs and a feeding trough", says: DOGS_SAY.walterShop, icon: menuIcon("kennels"), built: DOGS_SAY.walterBuilt, read: async () => { const d = remember("dogs", await getDogs()); return { owned: d.kennels.length, next: d.nextCost }; }, build: buildKennel },
  { Single: "Aquarium", once: true, about: "A tank to watch your fish swim in", icon: menuIcon("aquarium"), built: AQUARIUM_BUILT, read: async () => { const a = remember("aquarium", await getAquarium()); return { owned: a.built ? 1 : 0, next: a.cost }; }, build: buildAquarium },
  { Single: "Bonfire", once: true, about: "A fire to watch at night", icon: menuIcon("bonfire"), built: BONFIRE_BUILT, read: async () => { const b = remember("bonfire", await getBonfire()); return { owned: b.built ? 1 : 0, next: b.cost }; }, build: buildBonfire },
];
export default function CarpenterScreen({
  onSell,
  onItems,
  onOffline,
  onToast,
  random = Math.random,
}: {
  /** TOWNUI-3. */
  onSell?: () => void;
  onItems?: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
  random?: () => number;
}) {
  const shop = useBuilds(BUILDS, { verb: "Build", short: WALTER_SAYS.short, onOffline, onToast });
  if (!shop) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Walter is sharpening his pencil…
      </p>
    );
  }
  // His short line when nothing can be built yet.
  return <MerchantScreen onSell={onSell} merchant={WALTER_WALL} opening={shop.cant() ? WALTER_SAYS.short : undefined} onItems={onItems} onOffline={onOffline} onToast={onToast} random={random} more={shop.rows} />;
}
