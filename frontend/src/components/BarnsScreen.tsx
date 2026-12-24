import { balance } from "@shared/balance";
import type { InventoryItem } from "@shared/items";

const A = balance.animals;
const actionPrimary = "min-h-11 min-w-11 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const actionSecondary = "min-h-11 min-w-11 rounded-xl border-2 border-peach-600 bg-white px-3 font-semibold text-peach-600 disabled:opacity-50";
/** ANIMAL-13: "63% of the time (your Ranching chance)", or just "at your Ranching chance" when it isn't known. */
const odds = (chance: number | undefined) => (chance === undefined ? "at your Ranching chance" : `${chance}% of the time (your Ranching chance)`);
import type { BarnsResponse, CoopsResponse, PlayerStats } from "@shared/types";
import { useEffect, useState } from "react";
import { fillCoopTrough, fillTrough, gatherAll, gatherChicken, getBarns, getCoops, milkAll, milkCow, moveChicken, moveCow, nameChicken, nameCow } from "../api";
import { withEnergy } from "../energy";
import { animalIcon, barnIcon, coopIcon, itemIcon, menuIcon } from "../icons";
import { known, remember } from "../known";
import MenuItemRow from "./MenuItemRow";
import { energyFor, inUse, ownsAny, useMyTools } from "../myTools";
import ToolCard from "./ToolCard";
import NameField, { typedNameError } from "./NameField";
import Sheet from "./Sheet";
import type { Toast } from "./Toasts";

// Farm buildings: barns with cows (specs 045 and 048) and coops with chickens (docs/design/animals.md), one
// pattern described twice by BARNS and COOPS below. The list on the farm, and one building's
// page: collect all, the 4 slots, and the trough. Tapping an animal opens collect, Rename, Move.

/** An animal as these screens see it, whatever the server calls its "done today" field. */
export interface Animal {
  id: string;
  name: string;
  fed: boolean;
  done: boolean;
}

/** A building as these screens see it. */
export interface BuildingView {
  n: number;
  slots: (Animal | null)[];
  trough: number;
}

type Refusable<T> = Promise<{ kind: "done"; answer: T } | { kind: "refused"; message: string }>;
type Collected = { stats: PlayerStats; items: InventoryItem[]; got: { id: string; yes: boolean }[] };

export interface BuildingKind {
  Single: string;
  plural: string;
  listLabel: string;
  slotsLabel: string;
  slotWord: string;
  emptyWord: string;
  loading: string;
  /** SHELL-14: what the list says with none built yet. */
  none: string;
  icon: string;
  animal: "cow" | "chicken";
  animalPlural: string;
  slotIcon: string;
  troughIcon: (full: boolean) => string;
  doneWord: string;
  readyWord: string;
  collectAll: string;
  collectOne: string;
  productIcon: string;
  productName: string;
  gotOne: string;
  gotSome: (got: number, of: number) => string;
  gotNone: string;
  allDone: string;
  troughFull: string;
  /** ANIMAL-13: how feeding works, with the Ranching chance when it's known. */
  howTo: (chance: number | undefined) => string;
  /** The server's answers, turned into buildings and remembered under `plural` (DS-15). */
  read: () => Promise<BuildingView[]>;
  normalize: (answer: unknown) => BuildingView[];
  collect: (id: string) => Refusable<Collected>;
  collectEvery: (n: number) => Refusable<Collected>;
  fill: (n: number) => Refusable<{ stats: PlayerStats; items: InventoryItem[] }>;
  rename: (id: string, name: string) => Refusable<unknown>;
  move: (id: string, n: number) => Refusable<unknown>;
}

const fromBarns = (a: unknown): BuildingView[] =>
  (a as BarnsResponse).barns.map((b) => ({ n: b.barn, trough: b.trough, slots: b.stalls.map((c) => (c ? { id: c.id, name: c.name, fed: c.fed, done: c.milkedToday } : null)) }));
const fromCoops = (a: unknown): BuildingView[] =>
  (a as CoopsResponse).coops.map((b) => ({ n: b.coop, trough: b.trough, slots: b.nests.map((c) => (c ? { id: c.id, name: c.name, fed: c.fed, done: c.gatheredToday } : null)) }));

/** Each answer keeps its buildings; collecting answers carry which animals gave something. */
async function mapped<T>(p: Refusable<T>, norm: (a: T) => unknown): Refusable<unknown> {
  const r = await p;
  return r.kind === "done" ? { kind: "done", answer: norm(r.answer) } : r;
}

export const BARNS: BuildingKind = {
  Single: "Barn",
  plural: "barns",
  listLabel: "Your barns",
  slotsLabel: "Stalls",
  slotWord: "Stall",
  emptyWord: "Empty stall",
  loading: "Opening the barn doors…",
  none: "No barns yet.",
  icon: menuIcon("barns"),
  animal: "cow",
  animalPlural: "cows",
  slotIcon: barnIcon("stall"),
  troughIcon: (full) => barnIcon(full ? "trough-full" : "trough"),
  doneWord: "Milked today",
  readyWord: "Fed · ready to milk",
  collectAll: "Milk all",
  collectOne: "Milk",
  productIcon: itemIcon("milk"),
  productName: "Milk",
  gotOne: "Fresh milk!",
  gotSome: (got, of) => `${got} of ${of} cows gave milk.`,
  gotNone: "No milk this time.",
  allDone: "Everyone's been milked today.",
  troughFull: "Full: the cows eat tonight",
  howTo: (chance) => `Fill takes ${A.troughFeed} feed and ${A.fillEnergy} energy. A fed cow gives milk ${odds(chance)}.`,
  read: async () => BARNS.normalize(await getBarns()),
  normalize: (a) => remember("barns", fromBarns(a)),
  collect: (id) => mapped(milkCow(id), (a) => ({ ...a, got: a.milked.map((m) => ({ id: m.cowId, yes: m.milk })) })) as Refusable<Collected>,
  collectEvery: (n) => mapped(milkAll(n), (a) => ({ ...a, got: a.milked.map((m) => ({ id: m.cowId, yes: m.milk })) })) as Refusable<Collected>,
  fill: (n) => fillTrough(n),
  rename: nameCow,
  move: moveCow,
};

export const COOPS: BuildingKind = {
  Single: "Coop",
  plural: "coops",
  listLabel: "Your coops",
  slotsLabel: "Nests",
  slotWord: "Nest",
  emptyWord: "Empty nest",
  loading: "Opening the coop door…",
  none: "No coops yet.",
  icon: menuIcon("coops"),
  animal: "chicken",
  animalPlural: "chickens",
  slotIcon: coopIcon("nest"),
  troughIcon: (full) => coopIcon(full ? "trough-full" : "trough"),
  doneWord: "Gathered today",
  readyWord: "Fed · ready to gather",
  collectAll: "Gather all",
  collectOne: "Gather",
  productIcon: itemIcon("egg"),
  productName: "Egg",
  gotOne: "An egg!",
  gotSome: (got, of) => `${got} of ${of} chickens laid an egg.`,
  gotNone: "No egg this time.",
  allDone: "Every egg's been gathered today.",
  troughFull: "Full: the chickens eat tonight",
  howTo: (chance) => `Fill takes ${A.troughFeed} feed and ${A.fillEnergy} energy. A fed chicken lays an egg ${odds(chance)}.`,
  read: async () => COOPS.normalize(await getCoops()),
  normalize: (a) => remember("coops", fromCoops(a)),
  collect: (id) => mapped(gatherChicken(id), (a) => ({ ...a, got: a.gathered.map((g) => ({ id: g.chickenId, yes: g.egg })) })) as Refusable<Collected>,
  collectEvery: (n) => mapped(gatherAll(n), (a) => ({ ...a, got: a.gathered.map((g) => ({ id: g.chickenId, yes: g.egg })) })) as Refusable<Collected>,
  fill: (n) => fillCoopTrough(n),
  rename: nameChicken,
  move: moveChicken,
};

const filled = (slots: readonly unknown[]) => slots.filter((s) => s !== null).length;

/** The list of buildings on the farm. */
export function BuildingsScreen({ kind, onOpen, onOffline }: { kind: BuildingKind; onOpen: (n: number) => void; onOffline: () => void }) {
  const [list, setList] = useState<BuildingView[] | null>(known<BuildingView[]>(kind.plural));
  useEffect(() => {
    kind.read().then(setList).catch(onOffline);
  }, [kind, onOffline]);
  if (!list) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        {kind.loading}
      </p>
    );
  }
  if (list.length === 0) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        {kind.none}
      </p>
    );
  }
  return (
    <ul aria-label={kind.listLabel} className="flex flex-col gap-3">
      {list.map((b) => (
        <li key={b.n}>
          <MenuItemRow iconSrc={kind.icon} name={`${kind.Single} ${b.n}`} description={`${filled(b.slots)} of ${b.slots.length} ${kind.slotWord.toLowerCase()}s`} onClick={() => onOpen(b.n)} />
        </li>
      ))}
    </ul>
  );
}

/** How an animal is doing today, in a few words. */
export function animalState(kind: BuildingKind, a: Animal): string {
  if (a.done) return kind.doneWord;
  return a.fed ? kind.readyWord : "Not fed last night";
}

/** One building's page. */
export function BuildingScreen({
  kind,
  n,
  onStats,
  onItems,
  onOffline,
  onToast,
  energy,
  items,
  chance,
  reload = 0,
}: {
  kind: BuildingKind;
  n: number;
  onStats?: (stats: PlayerStats) => void;
  onItems?: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
  /** Energy now (DS-20). */
  energy?: number;
  /** The Bag, for the Milk pail in use until the server has sent the tools. */
  items?: InventoryItem[] | null;
  /** The Ranching chance in percent, when the page knows it (ANIMAL-13). */
  chance?: number;
  /** Changes when a farm-wide action changed the building: read it again in place. */
  reload?: number;
}) {
  const [list, setList] = useState<BuildingView[] | null>(known<BuildingView[]>(kind.plural));
  // DS-15: what was last known shows at once; the buttons wait for the fresh answer.
  const [fresh, setFresh] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [refusal, setRefusal] = useState<string | null>(null);

  useEffect(() => {
    kind.read().then((l) => { setList(l); setFresh(true); }).catch(onOffline);
  }, [kind, onOffline, reload]);
  const locked = busy || !fresh;
  const collectCost = energyFor("milk-pail", useMyTools(items)); // SKILL-16

  const view = list?.find((b) => b.n === n);
  if (!list || !view) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        {kind.loading}
      </p>
    );
  }

  const animals = view.slots.filter((s): s is Animal => s !== null);
  const open = animals.find((a) => a.id === openId) ?? null;
  const roomIn = list.filter((b) => b.n !== n && filled(b.slots) < b.slots.length).map((b) => b.n);
  const primary = "min-h-11 min-w-11 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
  const secondary = "min-h-11 min-w-11 rounded-xl border-2 border-peach-600 bg-white px-3 font-semibold text-peach-600 disabled:opacity-50";

  /** Runs one action; a refusal shows the server's words and re-reads. */
  const run = async <T,>(action: () => Refusable<T>, after: (answer: T) => void): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await action();
      if (result.kind === "done") {
        setList(kind.normalize(result.answer));
        after(result.answer);
      } else {
        setMessage(result.message);
        setList(await kind.read());
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  const collected = (answer: Collected) => {
    onStats?.(answer.stats);
    onItems?.(answer.items);
    const got = answer.got.filter((g) => g.yes).length;
    if (answer.got.length === 0) setMessage(kind.allDone);
    else if (got > 0) {
      setMessage(answer.got.length === 1 ? kind.gotOne : kind.gotSome(got, answer.got.length));
      onToast?.({ icon: kind.productIcon, text: `+${got} ${kind.productName}` });
    } else setMessage(kind.gotNone);
  };

  return (
    <div className="flex flex-col gap-4">
      {message && (
        <p role="status" className="text-center font-semibold text-peach-600">
          {message}
        </p>
      )}

      <ul aria-label={kind.slotsLabel} className="grid grid-cols-2 gap-3">
        {view.slots.map((a, i) =>
          a ? (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => {
                  setOpenId(a.id);
                  setName(a.name);
                  setRefusal(null);
                }}
                className="flex min-h-11 min-w-11 w-full flex-col items-center gap-1 rounded-2xl bg-card p-3 shadow-sm"
              >
                <img src={animalIcon(kind.animal)} alt="" width={96} height={96} className="h-24 w-24 rounded-xl bg-peach-100" />
                <span className="font-semibold">{a.name}</span>
                <span className="text-sm text-bark/70">{animalState(kind, a)}</span>
              </button>
            </li>
          ) : (
            <li key={`empty-${i}`} className="flex flex-col items-center gap-1 rounded-2xl bg-card p-3 shadow-sm">
              <img src={kind.slotIcon} alt="" width={96} height={96} className="h-24 w-24 rounded-xl bg-peach-100" />
              <span className="font-semibold">
                {kind.slotWord} {i + 1}
              </span>
              <span className="text-sm text-bark/70">{kind.emptyWord}</span>
            </li>
          ),
        )}
      </ul>

      <section aria-labelledby="trough" className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <img src={kind.troughIcon(view.trough > 0)} alt="" width={64} height={64} className="h-16 w-16 rounded-xl bg-peach-100" />
        <div className="flex-1">
          <h2 id="trough" className="font-rounded text-lg font-bold">
            Feeding trough
          </h2>
          <p className="text-bark/70">{view.trough ? kind.troughFull : "Empty"}</p>
        </div>
        <button
          type="button"
          disabled={locked || view.trough > 0}
          onClick={withEnergy(energy, A.fillEnergy, () =>
            run(
              () => kind.fill(n),
              (answer) => {
                onStats?.(answer.stats);
                onItems?.(answer.items);
                setMessage(null);
              },
            ),
          )}
          className={primary}
        >
          Fill
        </button>
      </section>
      <p className="text-center text-sm text-bark/70">{kind.howTo(chance)}</p>

      {open && (
        <Sheet labelledBy="animal-title" onClosed={() => setOpenId(null)}>
          {(close) => (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <img src={animalIcon(kind.animal)} alt="" width={64} height={64} className="h-16 w-16 rounded-xl bg-peach-100" />
                <div>
                  <h2 id="animal-title" className="font-rounded text-xl font-bold">
                    {open.name}
                  </h2>
                  <p className="text-bark/70">{animalState(kind, open)}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={locked || open.done}
                onClick={withEnergy(energy, collectCost, () =>
                  run(
                    () => kind.collect(open.id),
                    (a) => {
                      collected(a);
                      close();
                    },
                  ),
                )}
                className={primary}
              >
                {open.done ? kind.doneWord : `${kind.collectOne} (${collectCost} energy)`}
              </button>
              <NameField
                id="animal-name"
                label="Name"
                value={name}
                onChange={(v) => {
                  setName(v);
                  setRefusal(null);
                }}
                refusal={refusal}
              />
              <button
                type="button"
                disabled={locked || name === open.name || typedNameError(name) !== null || refusal !== null}
                onClick={async () => {
                  if (busy) return;
                  setBusy(true);
                  try {
                    const result = await kind.rename(open.id, name);
                    if (result.kind === "done") {
                      const next = kind.normalize(result.answer);
                      setList(next);
                      setMessage(`${next.find((b) => b.n === n)?.slots.find((s) => s?.id === open.id)?.name ?? name} it is!`);
                    } else setRefusal(result.message);
                    setBusy(false);
                  } catch {
                    onOffline();
                  }
                }}
                className={secondary}
              >
                Save name
              </button>
              {roomIn.length > 0 ? (
                <ul aria-label="Move to" className="flex flex-col gap-2">
                  {roomIn.map((b) => (
                    <li key={b}>
                      <button type="button" disabled={locked} onClick={() => void run(() => kind.move(open.id, b), () => close())} className={`${secondary} w-full`}>
                        Move to {kind.Single} {b}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-bark/70">
                  No other {kind.Single.toLowerCase()} has room to move to.
                </p>
              )}
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}

/** Barns (docs/design/animals.md), as before. */
export const BarnsScreen = (props: { onOpen: (n: number) => void; onOffline: () => void }) => <BuildingsScreen kind={BARNS} {...props} />;
export const BarnScreen = ({ barn, ...props }: { barn: number } & Omit<Parameters<typeof BuildingScreen>[0], "kind" | "n">) => (
  <BuildingScreen kind={BARNS} n={barn} {...props} />
);

/**
 * ANIMALUI-3, ANIMALUI-4: milk, gather or fill, building by building from the first, as far as `most` goes. A refusal
 * stops it, keeping what's done; a lost connection throws. The Barns and Coops pages and Todos (TODO-4) use it.
 */
export async function workEvery(kind: BuildingKind, list: readonly BuildingView[], action: "collect" | "fill", most: number) {
  const result: { stats?: PlayerStats; items?: InventoryItem[]; products: number; done: number; refused?: string } = { products: 0, done: 0 };
  for (const b of list) {
    if (result.done >= most) break;
    if (action === "collect" ? !b.slots.some((a) => a && !a.done) : b.trough !== 0) continue;
    const answer = action === "collect" ? await kind.collectEvery(b.n) : await kind.fill(b.n);
    if (answer.kind === "refused") {
      result.refused = answer.message;
      break;
    }
    result.stats = answer.answer.stats;
    result.items = answer.answer.items;
    const got = "got" in answer.answer ? (answer.answer as Collected).got : null;
    result.products += got?.filter((g) => g.yes).length ?? 0;
    result.done += got ? got.length : 1;
  }
  return result;
}

/** ANIMALUI: every building, farm-wide shortcuts, then Walter. */
export function ConsolidatedBuildingsScreen({ kind, stats, items, chance, onStats, onItems, onOffline, onToast, onWalter }: {
  kind: BuildingKind;
  stats: PlayerStats | undefined;
  items: InventoryItem[] | null;
  chance?: number;
  onStats?: (stats: PlayerStats) => void;
  onItems?: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
  onWalter: () => void;
}) {
  const [list, setList] = useState<BuildingView[] | null>(known<BuildingView[]>(kind.plural));
  const [fresh, setFresh] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const tools = useMyTools(items);
  const load = () => kind.read().then((l) => { setList(l); setFresh(true); }).catch(onOffline);
  useEffect(() => { void load(); }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list) return <p role="status" className="pt-5 text-center text-stone-600">{kind.loading}</p>;

  const toCollect = list.flatMap((b) => b.slots).filter((a) => a && !a.done).length;
  const emptyTroughs = list.filter((b) => b.trough === 0).length;
  const energy = stats?.energy.current ?? 0;
  const feed = items?.find((i) => i.itemId === "feed")?.quantity ?? 0;
  const pail = inUse("milk-pail", tools);
  const collectCost = energyFor("milk-pail", tools); // SKILL-16
  // ANIMALUI-2: each does as many as the player can pay for, and says so before the tap.
  const canCollect = Math.min(toCollect, pail?.usesLeft ?? 0, Math.floor(energy / collectCost));
  const canFill = Math.min(emptyTroughs, Math.floor(feed / A.troughFeed), Math.floor(energy / A.fillEnergy));
  const of = (n: number, all: number) => (n < all ? `${n} of ${all}` : `${n}`);
  const collectLabel =
    toCollect === 0 ? `${kind.collectAll} · Nothing ready`
    : !pail ? `${kind.collectAll} · ${ownsAny("milk-pail", tools) ? "Pick a milk pail" : "Need milk pail"}`
    : canCollect === 0 ? `${kind.collectAll} · Need ${collectCost - energy} more energy`
    : `${kind.collectAll} · ${of(canCollect, toCollect)} ${kind.animalPlural} · ${canCollect * collectCost} energy`;
  const fillLabel =
    emptyTroughs === 0 ? "Fill all troughs · Already full"
    : feed < A.troughFeed ? `Fill all troughs · Need ${A.troughFeed - feed} more Feed`
    : canFill === 0 ? `Fill all troughs · Need ${A.fillEnergy - energy} more energy`
    : `Fill all troughs · ${of(canFill, emptyTroughs)} troughs · ${canFill * A.troughFeed} Feed · ${canFill * A.fillEnergy} energy`;

  const run = async (action: "collect" | "fill") => {
    setBusy(true); setMessage(null);
    try {
      const { stats: lastStats, items: lastItems, products, done, refused } = await workEvery(kind, list, action, action === "collect" ? canCollect : canFill);
      if (lastStats) onStats?.(lastStats); if (lastItems) onItems?.(lastItems);
      setMessage(refused ?? (action === "collect" ? `${products} ${kind.productName.toLowerCase()}${products === 1 ? "" : "s"} collected.` : `${done} trough${done === 1 ? "" : "s"} filled.`));
    } catch { setMessage("That farm job could not finish."); }
    await load(); setRevision((n) => n + 1); setBusy(false);
  };

  return <div className="flex flex-col gap-4">
    <div aria-label={`Farm-wide ${kind.plural} actions`} className="grid grid-cols-2 gap-2">
      <button type="button" disabled={busy || !fresh || toCollect === 0 || !pail} onClick={withEnergy(energy, collectCost, () => run("collect"))} className={`${actionPrimary} min-h-14 py-2`}>{collectLabel}</button>
      <button type="button" disabled={busy || !fresh || emptyTroughs === 0 || feed < A.troughFeed} onClick={withEnergy(energy, A.fillEnergy, () => run("fill"))} className={`${actionPrimary} min-h-14 py-2`}>{fillLabel}</button>
    </div>
    {message && <p role="status" className="text-center font-semibold text-peach-600">{message}</p>}
    <ToolCard kind="milk-pail" items={items} noTool="You need a milk pail. Daisy gives your first one free." onOffline={onOffline} />
    {list.length === 0 ? <p className="text-center text-stone-600">{kind.none}</p> : list.map((b) => <section key={b.n} aria-labelledby={`${kind.Single}-${b.n}`} className="rounded-2xl bg-peach-100/40 p-3"><h2 id={`${kind.Single}-${b.n}`} className="mb-3 font-rounded text-lg font-bold">{kind.Single} {b.n}</h2><BuildingScreen reload={revision} kind={kind} n={b.n} items={items} energy={stats?.energy.current} chance={chance} onStats={onStats} onItems={onItems} onOffline={onOffline} onToast={onToast} /></section>)}
    <button type="button" onClick={onWalter} className={actionSecondary}>Add {kind.Single}</button>
  </div>;
}
/** A cow's state (docs/design/animals.md), as before. */
export const cowState = (cow: { fed: boolean; milkedToday: boolean }) => animalState(BARNS, { id: "", name: "", fed: cow.fed, done: cow.milkedToday });
