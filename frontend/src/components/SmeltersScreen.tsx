import { balance } from "@shared/balance";
import { type InventoryItem, type ItemId, itemName } from "@shared/items";
import { type OreId, SMELTS, ingotOf, smeltNeeds } from "@shared/smelting";
import type { PlayerStats, SmelterView, SmelterWorkResponse, SmeltersResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { getInventory, getSmelters, loadSmelters, takeIngots } from "../api";
import { itemIcon, smelterIcon } from "../icons";
import { known, remember } from "../known";
import Equation from "./Equation";
import Sheet from "./Sheet";
import type { Toast } from "./Toasts";

// Smelters, docs/ux/smelters.md (SMELTUI): "all" buttons, a card for each smelter, and a pop-up that asks
// which recipe. The server decides everything (docs/design/smelters.md).

const S = balance.smelting;
const primary = "min-h-11 min-w-11 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const secondary = "min-h-11 min-w-11 w-full rounded-xl px-3 font-semibold text-peach-600 ring-2 ring-peach-600";
const have = (items: readonly InventoryItem[], id: string) => items.find((i) => i.itemId === id)?.quantity ?? 0;

const partsOf = (ore: OreId) => Object.entries(smeltNeeds(ore)) as [ItemId, number][];

/** How many of `count` smelters can be loaded with this ore. */
export const canLoad = (ore: OreId, count: number, items: readonly InventoryItem[], energy: number) =>
  Math.min(count, ...partsOf(ore).map(([id, n]) => Math.floor(have(items, id) / n)), Math.floor(energy / S.loadEnergy));

/** Why not even one can be: "You need Coal.", "You need 1 more Oak Wood." */
function whyNot(ore: OreId, items: readonly InventoryItem[], energy: number): string | null {
  const short = partsOf(ore).filter(([id, n]) => have(items, id) < n).map(([id, n]) => (n > 1 ? `${n - have(items, id)} more ${itemName(id)}` : itemName(id)));
  return short.length ? `You need ${short.join(" and ")}.` : energy < S.loadEnergy ? "Too tired." : null;
}

export default function SmeltersScreen({
  items,
  energy = 0,
  onStats,
  onItems,
  onOffline,
  onToast,
  onWalter,
}: {
  /** The Bag; null until it's read. */
  items: InventoryItem[] | null;
  energy: number | undefined;
  onStats: (stats: PlayerStats) => void;
  onItems: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
  onWalter: () => void;
}) {
  const [state, setState] = useState(() => known<SmeltersResponse>("smelters"));
  const [fresh, setFresh] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  // What the ore is being asked for: one smelter, or all the empty ones.
  const [asking, setAsking] = useState<number | "all" | null>(null);

  const read = async () => {
    const [s, i] = await Promise.all([getSmelters(), getInventory()]);
    setState(remember("smelters", s));
    onItems(i);
    setFresh(true);
  };
  useEffect(() => {
    read().catch(onOffline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  if (!state || !items) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Stoking the fires…
      </p>
    );
  }
  const { smelters } = state;
  if (smelters.length === 0) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 text-center shadow-sm">
        <p className="font-semibold">No smelters yet.</p>
        <p className="text-bark/80">Walter Wall can build you one.</p>
        <button type="button" onClick={onWalter} className={`${primary} w-full`}>
          Visit Walter
        </button>
      </div>
    );
  }

  const run = async (request: ReturnType<typeof loadSmelters>, toast: (answer: SmelterWorkResponse) => Toast[]) => {
    setBusy(true);
    setRefusal(null);
    try {
      const answer = await request;
      if (answer.kind === "done") {
        const { answer: a } = answer;
        setState(remember("smelters", { smelters: a.smelters, nextCost: a.nextCost }));
        onStats(a.stats);
        onItems(a.items);
        toast(a).forEach((t) => onToast?.(t));
      } else {
        setRefusal(answer.message);
        await read(); // something changed elsewhere: show what's really there
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };
  const take = (target: { smelter: number } | { all: true }) =>
    run(takeIngots(target), (a) => a.got.map((g) => ({ icon: itemIcon(g.itemId), text: `+${g.quantity} ${itemName(g.itemId)}` })));
  const load = (ore: OreId, target: number | "all") =>
    run(loadSmelters(target === "all" ? { ore, all: true } : { ore, smelter: target }), (a) => [{ icon: smelterIcon("lit"), text: a.count === 1 ? "Loaded a smelter" : `Loaded ${a.count} smelters` }]);

  const off = busy || !fresh;
  const ready = smelters.filter((s) => s.ready).length;
  const empty = smelters.filter((s) => !s.ore).length;
  const canTake = Math.min(ready, Math.floor(energy / S.takeEnergy));
  const canFill = Math.max(...SMELTS.map(({ ore }) => canLoad(ore, empty, items, energy)));

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={off || canTake === 0} onClick={() => void take({ all: true })} className={`${primary} py-2`}>
          Take all
          <span className="block text-sm font-normal">{ready === 0 ? "Nothing ready" : canTake === 0 ? "Too tired" : `${canTake} of ${ready} · ${canTake * S.takeEnergy} energy`}</span>
        </button>
        <button type="button" disabled={off || canFill === 0} onClick={() => setAsking("all")} className={`${primary} py-2`}>
          Load all
          <span className="block text-sm font-normal">{empty === 0 ? "None empty" : energy < S.loadEnergy ? "Too tired" : canFill === 0 ? "Nothing to load" : `${empty} empty`}</span>
        </button>
      </div>
      {refusal && (
        <p role="status" className="text-center text-sm font-semibold">
          {refusal}
        </p>
      )}

      <ul aria-label="Smelters" className="flex flex-col gap-2">
        {smelters.map((s) => (
          <li key={s.smelter} className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
            <img src={smelterIcon(s.ready ? "ready" : s.ore ? "lit" : "empty")} alt="" width={72} height={72} className="h-18 w-18 shrink-0 rounded-xl bg-peach-100" />
            <div className="min-w-0 flex-1">
              <h2 className="font-rounded font-bold">Smelter {s.smelter}</h2>
              <p className="text-sm text-bark/80">{statusOf(s)}</p>
            </div>
            {s.ready ? (
              <button type="button" aria-label={`Take the ${itemName(ingotOf(s.ore)!)} from Smelter ${s.smelter}`} disabled={off || energy < S.takeEnergy} onClick={() => void take({ smelter: s.smelter })} className={primary}>
                Take
              </button>
            ) : (
              !s.ore && (
                <button type="button" aria-label={`Load Smelter ${s.smelter}`} disabled={off} onClick={() => setAsking(s.smelter)} className={primary}>
                  Load
                </button>
              )
            )}
          </li>
        ))}
      </ul>
      <button type="button" onClick={onWalter} className={secondary}>
        Add Smelter
      </button>

      {asking !== null && (
        <Sheet labelledBy="ore-title" onClosed={() => setAsking(null)}>
          {(close) => (
            <div className="flex flex-col gap-3">
              <h2 id="ore-title" className="font-rounded text-xl font-bold">
                What do you want to load?
              </h2>
              {SMELTS.map(({ ore, ingot }) => {
                const count = canLoad(ore, asking === "all" ? empty : 1, items, energy);
                const why = whyNot(ore, items, energy);
                return (
                  <button
                    key={ore}
                    type="button"
                    disabled={count === 0}
                    onClick={() => {
                      close();
                      void load(ore, asking);
                    }}
                    className={`flex flex-col items-center gap-1 rounded-lg border-4 bg-card p-2 ${count === 0 ? "border-peach-100" : "border-orchard"}`}
                  >
                    <span className="font-rounded font-bold">{itemName(ingot)}</span>
                    <Equation needs={partsOf(ore)} energy={S.loadEnergy} makes={ingot} have={(id) => have(items, id)} energyNow={energy} />
                    <span className="text-sm text-bark/80">{why ?? (asking === "all" ? `Loads ${count} of ${empty} · ${count * S.loadEnergy} energy` : `You have ${have(items, ore)} ${itemName(ore)}`)}</span>
                  </button>
                );
              })}
              <button type="button" onClick={close} className={secondary}>
                Not now
              </button>
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}

const statusOf = (s: SmelterView) => (!s.ore ? "Empty" : s.ready ? `${itemName(ingotOf(s.ore)!)} ready` : `Smelting ${itemName(s.ore)}. Ready tomorrow.`);
