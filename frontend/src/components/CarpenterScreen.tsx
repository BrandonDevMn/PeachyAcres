import { type InventoryItem, itemName } from "@shared/items";
import type { BarnsResponse, CoopsResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { buildAquarium, buildBarn, buildBonfire, buildCoop, buildCreamery, buildKennel, buildKitchen, buildSmelter, buildWorkbench, getBarns, getCoops, getCreameries, getDogs, getInventory, getKitchen, getSmelters, getAquarium, getBonfire, getWorkbench } from "../api";
import { DOGS_SAY } from "../dogs";
import { AQUARIUM_BUILT, BONFIRE_BUILT, CREAMERY_BUILT, KITCHEN_BUILT, SMELTER_BUILT, WALTER_SAYS, WALTER_WALL, WORKBENCH_BUILT } from "../carpenter";
import { itemIcon, menuIcon } from "../icons";
import { remember } from "../known";
import { BARNS, COOPS } from "./BarnsScreen";
import ConfirmDialog from "./ConfirmDialog";
import MerchantScreen, { type ShopDesk } from "./MerchantScreen";
import type { Toast } from "./Toasts";

// Walter Wall's shop (docs/design/town.md): his axes and what he buys, like any shop, and under the
// axes the workbench (crafting.md), kitchen (kitchen.md), smelters (smelters.md), creameries (creameries.md), barns, coops (animals.md), kennels (dogs.md), the aquarium (aquarium.md) and the bonfire (bonfire.md): the next of each
// with what it costs and what you have; Build asks first. The server decides everything.

type CostItem = "oak-wood" | "stone" | "glass" | "gold";
type Cost = Partial<Record<CostItem, number>>;
const COST_ORDER: readonly CostItem[] = ["oak-wood", "stone", "glass", "gold"];

/** What a cost asks for, in that order. */
const idsOf = (cost: Cost) => COST_ORDER.filter((id) => cost[id]);

/** The things Walter builds, from some of the same few things. What each read says is remembered, so the launcher shows a new one at once (SHELL-17). */
const BUILDS: readonly {
  Single: string;
  /** Built once and never again, so it has no number (CRAFT-1). */
  once?: true;
  about: string;
  /** His own words about it. */
  says?: string;
  icon: string;
  built?: string;
  read: () => Promise<{ owned: number; next: Cost }>;
  build: (n: number) => Promise<{ kind: "built" | "done"; answer: { items: InventoryItem[] } } | { kind: "refused"; message: string }>;
}[] = [
  { Single: "Workbench", once: true, about: "Make your own tools at your farm", icon: menuIcon("workbench"), built: WORKBENCH_BUILT, read: async () => { const w = remember("workbench", await getWorkbench()); return { owned: w.built ? 1 : 0, next: w.cost }; }, build: buildWorkbench },
  { Single: "Kitchen", once: true, about: "Cook food that gives health and energy", icon: menuIcon("kitchen"), built: KITCHEN_BUILT, read: async () => { const k = remember("kitchen", await getKitchen()); return { owned: k.built ? 1 : 0, next: k.cost }; }, build: buildKitchen },
  { Single: "Smelter", about: "Turns ore into ingots, or wood into Coal, overnight", icon: menuIcon("smelters"), built: SMELTER_BUILT, read: async () => { const s = remember("smelters", await getSmelters()); return { owned: s.smelters.length, next: s.nextCost }; }, build: buildSmelter },
  { Single: "Creamery", about: "Turns Milk into Mayonnaise, Cheese or Yogurt, overnight", icon: menuIcon("creamery"), built: CREAMERY_BUILT, read: async () => { const c = remember("creameries", await getCreameries()); return { owned: c.creameries.length, next: c.nextCost }; }, build: buildCreamery },
  { Single: "Barn", about: "4 stalls and a feeding trough", icon: menuIcon("barns"), read: async () => { const b: BarnsResponse = await getBarns(); BARNS.normalize(b); return { owned: b.barns.length, next: b.nextCost }; }, build: buildBarn },
  { Single: "Coop", about: "4 nest boxes and a feeding trough", icon: menuIcon("coops"), read: async () => { const c: CoopsResponse = await getCoops(); COOPS.normalize(c); return { owned: c.coops.length, next: c.nextCost }; }, build: buildCoop },
  // docs/design/dogs.md: Walter's words are the user's.
  { Single: "Kennel", about: "4 dogs and a feeding trough", says: DOGS_SAY.walterShop, icon: menuIcon("kennels"), built: DOGS_SAY.walterBuilt, read: async () => { const d = remember("dogs", await getDogs()); return { owned: d.kennels.length, next: d.nextCost }; }, build: buildKennel },
  { Single: "Aquarium", once: true, about: "A tank to watch your fish swim in", icon: menuIcon("aquarium"), built: AQUARIUM_BUILT, read: async () => { const a = remember("aquarium", await getAquarium()); return { owned: a.built ? 1 : 0, next: a.cost }; }, build: buildAquarium },
  { Single: "Bonfire", once: true, about: "A fire to watch at night", icon: menuIcon("bonfire"), built: BONFIRE_BUILT, read: async () => { const b = remember("bonfire", await getBonfire()); return { owned: b.built ? 1 : 0, next: b.cost }; }, build: buildBonfire },
];
interface Owned {
  owned: number;
  next: Cost;
}
const n = (x: number) => x.toLocaleString("en-US");
/** "a, b and c". */
const and = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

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
  const [owned, setOwned] = useState<Owned[] | null>(null);
  const [first, setFirst] = useState<InventoryItem[] | null>(null);
  const [asking, setAsking] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const readBuilds = () => Promise.all(BUILDS.map((k) => k.read()));

  useEffect(() => {
    Promise.all([readBuilds(), getInventory()])
      .then(([o, i]) => {
        setOwned(o);
        setFirst(i);
      })
      .catch(onOffline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  if (!owned || !first) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Walter is sharpening his pencil…
      </p>
    );
  }

  const have = (items: InventoryItem[], id: string) => items.find((i) => i.itemId === id)?.quantity ?? 0;
  const shortOf = (items: InventoryItem[], k: number) => COST_ORDER.some((id) => have(items, id) < (owned[k]!.next[id] ?? 0));
  const onOffer = (k: number) => !(BUILDS[k]!.once && owned[k]!.owned > 0);
  // His short line when nothing can be built yet.
  const short = BUILDS.every((_, k) => !onOffer(k) || shortOf(first, k));
  const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
  const nameOf = (k: number) => (BUILDS[k]!.once ? BUILDS[k]!.Single : `${BUILDS[k]!.Single} ${owned[k]!.owned + 1}`);

  const build = async (k: number, desk: ShopDesk) => {
    if (busy) return;
    setBusy(true);
    const kind = BUILDS[k]!;
    const name = nameOf(k);
    try {
      const answer = await kind.build(owned[k]!.owned + 1);
      if (answer.kind === "built" || answer.kind === "done") {
        desk.setItems(answer.answer.items);
        setOwned(await readBuilds());
        desk.say(kind.built ?? WALTER_SAYS.built);
        onToast?.({ icon: kind.icon, text: `${name} built` });
      } else {
        desk.say(WALTER_SAYS.short);
        const [o, i] = await Promise.all([readBuilds(), getInventory()]);
        setOwned(o);
        desk.setItems(i);
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  const builds = (desk: ShopDesk) => {
    const items = desk.items ?? first;
    return (
    <div className="flex flex-col gap-4">
      {BUILDS.map((kind, k) => {
        if (!onOffer(k)) return null;
        const cost = owned[k]!.next;
        return (
          <section key={kind.Single} aria-labelledby={`build-${kind.Single}`} className="flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
            <div className="flex items-center gap-3">
              <img src={kind.icon} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-xl bg-peach-100" />
              <div>
                <h2 id={`build-${kind.Single}`} className="font-rounded text-lg font-bold">
                  Build {nameOf(k)}
                </h2>
                <p className="text-sm text-bark/70">{kind.about}</p>
                {kind.says && <p className="text-sm text-bark/70">{kind.says}</p>}
              </div>
            </div>
            <ul aria-label={`${kind.Single} cost`} className="flex flex-col gap-2">
              {idsOf(cost).map((id) => {
                const need = cost[id] ?? 0;
                const got = have(items, id);
                return (
                  <li key={id} className="flex items-center gap-3">
                    <img src={itemIcon(id)} alt="" width={32} height={32} className="h-8 w-8 rounded-lg bg-peach-100" />
                    <span className="flex-1 font-semibold">
                      {n(need)} {itemName(id)}
                    </span>
                    <span className={`text-sm tabular-nums ${got < need ? "font-semibold text-red-700" : "text-bark/70"}`}>
                      {got < need ? `You need ${n(need - got)} more` : `You have ${n(got)}`}
                    </span>
                  </li>
                );
              })}
            </ul>
            <button type="button" disabled={shortOf(items, k) || busy} onClick={() => setAsking(k)} className={primary}>
              Build {nameOf(k)}
            </button>
          </section>
        );
      })}

      {asking !== null && (
        <ConfirmDialog
          tone="normal"
          title={`Build ${nameOf(asking)}?`}
          text={`Build ${nameOf(asking)} for ${and(idsOf(owned[asking]!.next).map((id) => `${n(owned[asking]!.next[id] ?? 0)} ${itemName(id)}`))}?`}
          confirmLabel="Build"
          cancelLabel="Not now"
          onConfirm={() => {
            const k = asking;
            setAsking(null);
            void build(k, desk);
          }}
          onCancel={() => setAsking(null)}
        />
      )}
    </div>
    );
  };

  return <MerchantScreen onSell={onSell} merchant={WALTER_WALL} opening={short ? WALTER_SAYS.short : undefined} onItems={onItems} onOffline={onOffline} onToast={onToast} random={random} more={builds} />;
}
