import { type InventoryItem, type ItemId, itemName } from "@shared/items";
import type { PlayerStats } from "@shared/types";
import { Fragment, useEffect, useState } from "react";
import { type Answer, getInventory } from "../api";
import { withEnergy } from "../energy";
import { itemIcon } from "../icons";
import { known, remember } from "../known";
import { choicesOf, pickOf, using } from "../swap";
import Equation from "./Equation";
import FishChoice from "./FishChoice";
import Sheet, { sheetBody, sheetList } from "./Sheet";
import type { Toast } from "./Toasts";

// A machine that works overnight: smelters (docs/ux/smelters.md, SMELTUI), creameries
// (docs/ux/creameries.md, CREAMUI) and alchemy stands (docs/ux/alchemy.md, ALCHUI). "All" buttons, a card for each, and a pop-up that asks which recipe.
// The server decides everything (docs/design/smelters.md, docs/design/creameries.md).

const primary = "min-h-11 min-w-11 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const secondary = "min-h-11 min-w-11 w-full rounded-xl px-3 font-semibold text-peach-600 ring-2 ring-peach-600";
const have = (items: readonly InventoryItem[], id: string) => items.find((i) => i.itemId === id)?.quantity ?? 0;

/** One machine, whichever kind it is. */
export interface MachineView {
  n: number;
  /** What names its load, or null when it's empty. */
  load: string | null;
  ready: boolean;
}
export interface Recipe {
  /** What names the load in a request. */
  load: string;
  makes: ItemId;
  needs: Partial<Record<ItemId, number>>;
  /** What the pop-up says you have. */
  shows: readonly ItemId[];
  /** ALCH-3: `item` in `needs` can be any of these; the pop-up asks which. */
  swap?: { item: ItemId; for: readonly ItemId[] };
}
export type Target = { n: number } | { all: true };
interface Worked<State> {
  state: State;
  count: number;
  got: InventoryItem[];
  stats: PlayerStats;
  items: InventoryItem[];
}
/** What differs between the machines. */
export interface MachineKind<State> {
  /** "Smelter", "Smelters". */
  Name: string;
  Names: string;
  /** Where its last answer is kept (known.ts). */
  key: "smelters" | "creameries" | "alchemy";
  loading: string;
  /** Who has them. */
  seller: string;
  energy: { loadEnergy: number; takeEnergy: number };
  recipes: readonly Recipe[];
  /** While it works: "Smelting Iron Ore. Ready tomorrow." */
  working: (recipe: Recipe) => string;
  icon: (state: "empty" | "working" | "ready") => string;
  read: () => Promise<State>;
  machinesOf: (state: State) => MachineView[];
  load: (load: string, target: Target, pick?: ItemId) => Promise<Answer<Worked<State>>>;
  take: (target: Target) => Promise<Answer<Worked<State>>>;
}

const partsOf = (recipe: Recipe) => Object.entries(recipe.needs) as [ItemId, number][];

/** The recipe as it would go in now: with the player's pick, or what they have most of. */
export const asPicked = (recipe: Recipe, items: readonly InventoryItem[], picked?: ItemId | null): Recipe => using(recipe, pickOf(recipe, items, picked));
const nameIn = (recipe: Recipe, id: ItemId) => (recipe.swap?.for.includes(id) ? "Common fish" : itemName(id));
const and = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

/** How many of `count` machines can be loaded with this. */
export const canLoad = (recipe: Recipe, count: number, items: readonly InventoryItem[], energy: number, loadEnergy: number) =>
  Math.min(count, ...partsOf(recipe).map(([id, n]) => Math.floor(have(items, id) / n)), Math.floor(energy / loadEnergy));

/** Why not even one can be: "You need Coal.", "You need 1 more Oak Wood." */
function whyNot(recipe: Recipe, items: readonly InventoryItem[], energy: number, loadEnergy: number): string | null {
  const short = partsOf(recipe).filter(([id, n]) => have(items, id) < n).map(([id, n]) => (n > 1 ? `${n - have(items, id)} more ${nameIn(recipe, id)}` : nameIn(recipe, id)));
  return short.length ? `You need ${and(short)}.` : energy < loadEnergy ? "Too tired." : null;
}

/** What every machine's page is given. */
export interface MachinePageProps {
  /** The Bag; null until it's read. */
  items: InventoryItem[] | null;
  energy: number | undefined;
  onStats: (stats: PlayerStats) => void;
  onItems: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
  onWalter: () => void;
}

export default function MachinesScreen<State extends object>({ kind, items, energy = 0, onStats, onItems, onOffline, onToast, onWalter }: MachinePageProps & { kind: MachineKind<State> }) {
  const S = kind.energy;
  const { Name, Names, recipes } = kind;
  const name = Name.toLowerCase();
  const names = Names.toLowerCase();
  const recipeOf = (load: string) => recipes.find((r) => r.load === load)!;
  const [state, setState] = useState(() => known<State>(kind.key));
  const [fresh, setFresh] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  // What a recipe is being asked for: one machine, or all the empty ones.
  const [asking, setAsking] = useState<number | "all" | null>(null);
  /** ALCH-3: the fish the player picked. */
  const [picked, setPicked] = useState<ItemId | null>(null);

  const read = async () => {
    const [s, i] = await Promise.all([kind.read(), getInventory()]);
    setState(remember(kind.key, s));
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
        {kind.loading}
      </p>
    );
  }
  const machines = kind.machinesOf(state);
  if (machines.length === 0) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 text-center shadow-sm">
        <p className="font-semibold">No {names} yet.</p>
        <p className="text-bark/80">{kind.seller}</p>
        <button type="button" onClick={onWalter} className={`${primary} w-full`}>
          Visit {kind.seller.split(" ")[0]}
        </button>
      </div>
    );
  }

  const run = async (request: Promise<Answer<Worked<State>>>, toast: (answer: Worked<State>) => Toast[]) => {
    setBusy(true);
    setRefusal(null);
    try {
      const answer = await request;
      if (answer.kind === "done") {
        const { answer: a } = answer;
        setState(remember(kind.key, a.state));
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
  const take = (target: Target) =>
    run(kind.take(target), (a) => a.got.map((g) => ({ icon: itemIcon(g.itemId), text: `+${g.quantity} ${itemName(g.itemId)}` })));
  const load = (what: string, target: number | "all", pick?: ItemId) =>
    run(kind.load(what, target === "all" ? { all: true } : { n: target }, pick), (a) => [{ icon: kind.icon("working"), text: a.count === 1 ? `Loaded ${/^[aeiou]/.test(name) ? "an" : "a"} ${name}` : `Loaded ${a.count} ${names}` }]);

  const off = busy || !fresh;
  const ready = machines.filter((s) => s.ready).length;
  const empty = machines.filter((s) => !s.load).length;
  const canTake = Math.min(ready, Math.floor(energy / S.takeEnergy));
  /** With energy to spare: DS-20 has its own answer when there isn't. */
  const canFill = Math.max(...recipes.map((recipe) => canLoad(asPicked(recipe, items), empty, items, Infinity, S.loadEnergy)));

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={off || ready === 0} onClick={withEnergy(energy, S.takeEnergy, () => take({ all: true }))} className={`${primary} py-2`}>
          Take all
          <span className="block text-sm font-normal">{ready === 0 ? "Nothing ready" : canTake === 0 ? "Too tired" : `${canTake} of ${ready} · ${canTake * S.takeEnergy} energy`}</span>
        </button>
        <button type="button" disabled={off || canFill === 0} onClick={withEnergy(energy, S.loadEnergy, () => setAsking("all"))} className={`${primary} py-2`}>
          Load all
          <span className="block text-sm font-normal">{empty === 0 ? "None empty" : canFill === 0 ? "Nothing to load" : energy < S.loadEnergy ? "Too tired" : `${empty} empty`}</span>
        </button>
      </div>
      {refusal && (
        <p role="status" className="text-center text-sm font-semibold">
          {refusal}
        </p>
      )}

      <ul aria-label={Names} className="flex flex-col gap-2">
        {machines.map((s) => (
          <li key={s.n} className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
            <img src={kind.icon(s.ready ? "ready" : s.load ? "working" : "empty")} alt="" width={72} height={72} className="h-18 w-18 shrink-0 rounded-xl bg-peach-100" />
            <div className="min-w-0 flex-1">
              <h2 className="font-rounded font-bold">{Name} {s.n}</h2>
              <p className="text-sm text-bark/80">{!s.load ? "Empty" : s.ready ? `${itemName(recipeOf(s.load).makes)} ready` : kind.working(recipeOf(s.load))}</p>
            </div>
            {s.ready ? (
              <button type="button" aria-label={`Take the ${itemName(recipeOf(s.load!).makes)} from ${Name} ${s.n}`} disabled={off} onClick={withEnergy(energy, S.takeEnergy, () => take({ n: s.n }))} className={primary}>
                Take
              </button>
            ) : (
              !s.load && (
                <button type="button" aria-label={`Load ${Name} ${s.n}`} disabled={off} onClick={() => setAsking(s.n)} className={primary}>
                  Load
                </button>
              )
            )}
          </li>
        ))}
      </ul>
      <button type="button" onClick={onWalter} className={secondary}>
        Add {Name}
      </button>

      {asking !== null && (
        <Sheet labelledBy="load-title" onClosed={() => setAsking(null)}>
          {(close) => (
            <div className={sheetBody}>
              <h2 id="load-title" className="font-rounded text-xl font-bold">
                What do you want to load?
              </h2>
              <div role="group" aria-label="Recipes" className={sheetList}>
                {recipes.map((plain) => {
                  const recipe = asPicked(plain, items, picked);
                  const pick = pickOf(plain, items, picked);
                  const count = canLoad(recipe, asking === "all" ? empty : 1, items, energy, S.loadEnergy);
                  const why = whyNot(recipe, items, energy, S.loadEnergy);
                  return (
                    <Fragment key={recipe.load}>
                    <FishChoice choices={choicesOf(plain, items)} pick={pick} items={items} onPick={setPicked} />
                    <button
                      type="button"
                      disabled={canLoad(recipe, 1, items, Infinity, S.loadEnergy) === 0}
                      onClick={withEnergy(energy, S.loadEnergy, () => {
                        close();
                        void load(recipe.load, asking, plain.swap && pick);
                      })}
                      className={`flex shrink-0 flex-col items-center gap-1 rounded-lg border-4 bg-card p-2 ${count === 0 ? "border-peach-100" : "border-orchard"}`}
                    >
                      <span className="font-rounded font-bold">{itemName(recipe.makes)}</span>
                      <Equation needs={partsOf(recipe)} energy={S.loadEnergy} makes={recipe.makes} have={(id) => have(items, id)} energyNow={energy} />
                      <span className="text-sm text-bark/80">{why ?? (asking === "all" ? `Loads ${count} of ${empty} · ${count * S.loadEnergy} energy` : `You have ${and((recipe.swap ? partsOf(recipe).map(([id]) => id) : recipe.shows).map((id) => `${have(items, id)} ${itemName(id)}`))}`)}</span>
                    </button>
                    </Fragment>
                  );
                })}
              </div>
              <button type="button" onClick={close} className={`${secondary} shrink-0`}>
                Not now
              </button>
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}
