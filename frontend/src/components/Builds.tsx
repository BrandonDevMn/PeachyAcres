import { type InventoryItem, itemName } from "@shared/items";
import { useEffect, useState } from "react";
import { getInventory } from "../api";
import { itemIcon } from "../icons";
import ConfirmDialog from "./ConfirmDialog";
import type { ShopDesk } from "./MerchantScreen";
import type { Toast } from "./Toasts";

// What a townsperson builds or sells for the farm: Walter's buildings (CRAFT-1, SMELT-1 and so on) and Brewce's stands and table
// (ALCH-1, MAGIC-1). The next of each with what it costs and what you have; the button asks first. The server decides everything.

type CostItem = "oak-wood" | "wood-planks" | "stone" | "glass" | "paper" | "gold";
type Cost = Partial<Record<CostItem, number>>;
const COST_ORDER: readonly CostItem[] = ["oak-wood", "wood-planks", "stone", "glass", "paper", "gold"];

/** What a cost asks for, in that order. */
const idsOf = (cost: Cost) => COST_ORDER.filter((id) => cost[id]);

export interface Build {
  Single: string;
  /** Built once and never again, so it has no number (CRAFT-1). */
  once?: true;
  about: string;
  /** Their own words about it. */
  says?: string;
  icon: string;
  /** What they say after. */
  built: string;
  read: () => Promise<{ owned: number; next: Cost }>;
  build: (n: number) => Promise<{ kind: "built" | "done"; answer: { items: InventoryItem[] } } | { kind: "refused"; message: string }>;
}
interface Owned {
  owned: number;
  next: Cost;
}
const n = (x: number) => x.toLocaleString("en-US");
/** "a, b and c". */
const and = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

/**
 * Everything they offer, as rows for their Buy tab; null until it's read. `cant` says whether nothing on offer can be paid for
 * yet, going by all it takes or by one thing.
 */
export function useBuilds(builds: readonly Build[], { verb, short, onOffline, onToast }: { verb: "Build" | "Buy"; short: string; onOffline: () => void; onToast?: (toast: Toast) => void }) {
  const [owned, setOwned] = useState<Owned[] | null>(null);
  const [first, setFirst] = useState<InventoryItem[] | null>(null);
  const [asking, setAsking] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const readBuilds = () => Promise.all(builds.map((k) => k.read()));

  useEffect(() => {
    Promise.all([readBuilds(), getInventory()])
      .then(([o, i]) => {
        setOwned(o);
        setFirst(i);
      })
      .catch(onOffline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  if (!owned || !first) return null;

  const have = (items: InventoryItem[], id: string) => items.find((i) => i.itemId === id)?.quantity ?? 0;
  const shortOf = (items: InventoryItem[], k: number) => COST_ORDER.some((id) => have(items, id) < (owned[k]!.next[id] ?? 0));
  const onOffer = (k: number) => !(builds[k]!.once && owned[k]!.owned > 0);
  const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
  const nameOf = (k: number) => (builds[k]!.once ? builds[k]!.Single : `${builds[k]!.Single} ${owned[k]!.owned + 1}`);

  const build = async (k: number, desk: ShopDesk) => {
    if (busy) return;
    setBusy(true);
    const kind = builds[k]!;
    const name = nameOf(k);
    try {
      const answer = await kind.build(owned[k]!.owned + 1);
      if (answer.kind === "built" || answer.kind === "done") {
        desk.setItems(answer.answer.items);
        setOwned(await readBuilds());
        desk.say(kind.built);
        onToast?.({ icon: kind.icon, text: `${name} ${verb === "Build" ? "built" : "is yours"}` });
      } else {
        desk.say(short);
        const [o, i] = await Promise.all([readBuilds(), getInventory()]);
        setOwned(o);
        desk.setItems(i);
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  const rows = (desk: ShopDesk) => {
    const items = desk.items ?? first;
    return (
    <div className="flex flex-col gap-4">
      {builds.map((kind, k) => {
        if (!onOffer(k)) return null;
        const cost = owned[k]!.next;
        return (
          <section key={kind.Single} aria-labelledby={`build-${kind.Single}`} className="flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
            <div className="flex items-center gap-3">
              <img src={kind.icon} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-xl bg-peach-100" />
              <div>
                <h2 id={`build-${kind.Single}`} className="font-rounded text-lg font-bold">
                  {verb} {nameOf(k)}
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
              {verb} {nameOf(k)}
            </button>
          </section>
        );
      })}

      {asking !== null && (
        <ConfirmDialog
          tone="normal"
          title={`${verb} ${nameOf(asking)}?`}
          text={`${verb} ${nameOf(asking)} for ${and(idsOf(owned[asking]!.next).map((id) => `${n(owned[asking]!.next[id] ?? 0)} ${itemName(id)}`))}?`}
          confirmLabel={verb}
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


  const cant = (id?: CostItem) => builds.every((_, k) => !onOffer(k) || (id ? have(first, id) < (owned[k]!.next[id] ?? 0) : shortOf(first, k)));
  return { rows, cant, first };
}
