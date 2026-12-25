import type { InventoryItem } from "@shared/items";
import { itemName } from "@shared/items";
import type { AlchemyResponse, CreameriesResponse, DogsResponse, JobsResponse, Month, PlayerStats, PlotsResponse, SmeltersResponse } from "@shared/types";
import { useEffect, useRef, useState } from "react";
import { type Answer, fieldAll, fillKennelTrough, getDogs, getPlots, sendAllDogs } from "../api";
import { itemIcon } from "../icons";
import { known, onKnown, remember } from "../known";
import type { Page } from "../menus";
import { myTools, useMyTools } from "../myTools";
import { type Farm, type Todo, type TodoJob, jobsFor, todosFor } from "../todos";
import AutoArrows from "./AutoArrows";
import { BARNS, type BuildingView, COOPS, workEvery } from "./BarnsScreen";
import { ALCHEMY } from "./AlchemyScreen";
import { CREAMERY } from "./CreameryScreen";
import { rememberField } from "./FieldScreen";
import type { MachineKind } from "./MachinesScreen";
import { SMELTER } from "./SmeltersScreen";
import type { Toast } from "./Toasts";

// Where the game opens, docs/ux/todos.md (TODO): what's worth doing now, most of it done with one tap.

/** What a done job says and changes. */
interface Done {
  /** What it brought back, each with its picture. */
  got?: { icon: string; name: string; quantity: number }[];
  /** What it did: "Filled 2 troughs". */
  did?: { verb: string; count: number; one: string };
  /** What it says when it brought nothing back. */
  nothing?: string;
  refused?: string;
  stats?: PlayerStats;
  items?: InventoryItem[];
}
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const refusal = (refused: string): Done => ({ refused });
const didText = ({ verb, count, one }: NonNullable<Done["did"]>) => `${verb} ${plural(count, one)}`;

/** TODO-4: one job's toasts. */
const toastsOf = ({ got = [], did, nothing, refused }: Done): Toast[] => [
  ...got.map((g) => ({ icon: g.icon, text: `+${g.quantity} ${g.name}` })),
  ...(did ? [{ text: didText(did) }] : []),
  ...(nothing ? [{ text: nothing }] : []),
  ...(refused ? [{ text: refused }] : []),
];

/** TODO-8: many jobs' toasts: one for everything they brought back, one for what they did, and each refusal once. */
export function toastsOfAll(all: readonly Done[]): Toast[] {
  const got = new Map<string, { icon: string; name: string; quantity: number }>();
  for (const g of all.flatMap((d) => d.got ?? [])) got.set(g.name, { ...g, quantity: g.quantity + (got.get(g.name)?.quantity ?? 0) });
  const did = new Map<string, NonNullable<Done["did"]>>();
  for (const d of all.flatMap((x) => x.did ?? [])) did.set(d.verb, { ...d, count: d.count + (did.get(d.verb)?.count ?? 0) });
  const finds = [...got.values()];
  const words = [...did.values()].map(didText).join(", ");
  const nothing = finds.length === 0 && !words ? all.find((d) => d.nothing)?.nothing : undefined;
  return [
    ...(finds.length ? [{ text: finds.map((g) => `+${g.quantity} ${g.name}`).join(", "), finds: finds.map((g) => ({ icon: g.icon, count: `×${g.quantity}` })) }] : []),
    // One sentence: only its first word keeps its capital.
    ...(words ? [{ text: words.charAt(0) + words.slice(1).toLowerCase() }] : []),
    ...(nothing ? [{ text: nothing }] : []),
    ...[...new Set(all.flatMap((d) => d.refused ?? []))].map((text) => ({ text })),
  ];
}

/** TODO-4: do it, as the page's own bulk button would, and keep what the farm looks like after. */
async function perform(job: TodoJob): Promise<Done> {
  switch (job.kind) {
    case "fill":
      if (job.where === "dogs") return fillKennels(job.count);
      return building(job.where, "fill", job.count);
    case "collect":
      return building(job.where, "collect", job.count);
    case "water": {
      const answer = await fieldAll("water");
      if (answer.kind !== "done") {
        remember("plots", await getPlots());
        return refusal(answer.message);
      }
      const { plots, items, stats, slots, fruit = [] } = answer.result;
      plots.forEach((p) => rememberField(p.plot, p.slots));
      remember("plots", { plots: plots.map(({ slots: _, ...counts }) => counts), nextPrice: known<PlotsResponse>("plots")?.nextPrice ?? 0 });
      return { stats, items, did: { verb: "Watered", count: slots, one: "plant" }, ...(fruit.length ? { got: fruit.map((f) => ({ icon: itemIcon(f.itemId), name: itemName(f.itemId), quantity: f.quantity })) } : {}) };
    }
    case "take":
      return job.from === "smelters" ? takeAll(SMELTER) : job.from === "creameries" ? takeAll(CREAMERY) : takeAll(ALCHEMY);
    case "send": {
      const answer = await sendAllDogs();
      if (answer.kind !== "done") {
        remember("dogs", await getDogs());
        return refusal(answer.message);
      }
      remember("dogs", answer.answer);
      const finds = answer.answer.adventures.flatMap((a) => (a.found ? [a.found] : []));
      return {
        stats: answer.answer.stats,
        items: answer.answer.items,
        ...(finds.length ? { got: finds.map((f) => ({ icon: itemIcon(f.itemId), name: itemName(f.itemId), quantity: f.quantity })) } : { nothing: "The dogs are back. No finds this time." }),
      };
    }
  }
}

async function building(where: "barns" | "coops", action: "fill" | "collect", count: number): Promise<Done> {
  const kind = where === "barns" ? BARNS : COOPS;
  const { stats, items, products, done, refused } = await workEvery(kind, known<BuildingView[]>(kind.plural) ?? [], action, count);
  await kind.read(); // remembers it
  const said: Done = action === "fill" ? { did: { verb: "Filled", count: done, one: "trough" } } : products ? { got: [{ icon: kind.productIcon, name: kind.productName, quantity: products }] } : { nothing: kind.gotNone };
  return { stats, items, refused, ...(done ? said : {}) };
}

async function fillKennels(count: number): Promise<Done> {
  const empty = (known<DogsResponse>("dogs")?.kennels ?? []).filter((k) => !k.trough && k.dogs.some(Boolean)).slice(0, count);
  const after: Done = {};
  let filled = 0;
  for (const k of empty) {
    const answer = await fillKennelTrough(k.kennel);
    if (answer.kind === "refused") {
      remember("dogs", await getDogs());
      after.refused = answer.message;
      break;
    }
    filled += 1;
    remember("dogs", answer.answer);
    after.stats = answer.answer.stats;
    after.items = answer.answer.items;
  }
  if (filled) after.did = { verb: "Filled", count: filled, one: "trough" };
  return after;
}

async function takeAll<State extends object>(kind: MachineKind<State>): Promise<Done> {
  const answer: Awaited<ReturnType<MachineKind<State>["take"]>> & Answer<unknown> = await kind.take({ all: true });
  if (answer.kind !== "done") {
    remember(kind.key, await kind.read());
    return refusal(answer.message);
  }
  const { state, stats, items, got } = answer.answer;
  remember(kind.key, state);
  return { stats, items, got: got.map((g) => ({ icon: itemIcon(g.itemId), name: itemName(g.itemId), quantity: g.quantity })) };
}

export default function TodosScreen({
  stats,
  month,
  day,
  items,
  places,
  fresh,
  onStats,
  onItems,
  onGo,
  onToast,
  onOffline,
}: {
  stats: PlayerStats | undefined;
  month: Month;
  /** Of the season (FARM-12). */
  day?: number;
  items: InventoryItem[] | null;
  places: Farm["places"];
  /** FARMUI-20: buttons that do something wait until the farm has been read again. */
  fresh: boolean;
  onStats: (stats: PlayerStats) => void;
  onItems: (items: InventoryItem[]) => void;
  onGo: (page: Page) => void;
  onToast: (toast: Toast) => void;
  onOffline: () => void;
}) {
  // What the game last knew (known.ts), kept up to date as answers arrive.
  const [, setTold] = useState(0);
  useEffect(() => onKnown(() => setTold((n) => n + 1)), []);
  const tools = useMyTools(items);
  const [running, setRunning] = useState<string | null>(null);

  /** TODO-8: Handle all is on. */
  const [handling, setHandling] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);

  /** The farm as it was last read, with what the player has now. */
  const farmWith = (energy: number, bag: InventoryItem[] | null, using: Farm["tools"]): Farm => ({
    energy,
    month,
    day,
    items: bag,
    tools: using,
    plots: known<PlotsResponse>("plots"),
    barns: known<BuildingView[]>("barns"),
    coops: known<BuildingView[]>("coops"),
    dogs: known<DogsResponse>("dogs"),
    smelters: known<SmeltersResponse>("smelters"),
    creameries: known<CreameriesResponse>("creameries"),
    alchemy: known<AlchemyResponse>("alchemy"),
    jobs: known<JobsResponse>("jobs"),
    places,
  });
  const energyNow = stats?.energy.current ?? Infinity;
  const rows = todosFor(farmWith(energyNow, items, tools));
  const jobs = rows.filter((t) => t.job && t.covers);

  // TODO-8: each job once, in the rows' order, worked out again after each from what it left.
  const handleAll = async () => {
    if (running) return;
    setHandling(true);
    const all: Done[] = [];
    const tried = new Set<string>();
    let energy = energyNow;
    let bag = items;
    try {
      while (alive.current) {
        const todo = jobsFor(farmWith(energy, bag, myTools() ?? tools)).find((t) => !tried.has(t.id));
        if (!todo) break;
        tried.add(todo.id);
        setRunning(todo.id);
        const done = await perform(todo.job);
        all.push(done);
        if (done.stats) {
          energy = done.stats.energy.current;
          onStats(done.stats);
        }
        if (done.items) onItems((bag = done.items));
      }
      toastsOfAll(all).forEach((t) => onToast(t));
      setRunning(null);
      setHandling(false);
    } catch {
      onOffline();
    }
  };

  const tap = async (todo: Todo) => {
    if (todo.go) return onGo(todo.go);
    if (running || !todo.job) return;
    setRunning(todo.id);
    try {
      const done = await perform(todo.job);
      if (done.stats) onStats(done.stats);
      if (done.items) onItems(done.items);
      toastsOf(done).forEach((t) => onToast(t));
      setRunning(null);
    } catch {
      onOffline();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {(jobs.length > 0 || handling) && (
        <button
          type="button"
          onClick={() => void handleAll()}
          disabled={!handling && (!fresh || running !== null)}
          aria-disabled={handling || undefined}
          aria-busy={handling}
          className="flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-peach-600 px-4 font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
        >
          {handling && <AutoArrows turning quick />}
          <span className="flex min-w-0 flex-col items-center">
            <span className="text-lg">{handling ? "Working…" : "Handle all"}</span>
            <span aria-live="polite" className="max-w-full truncate text-sm font-normal opacity-90">
              {handling ? (rows.find((t) => t.id === running)?.title ?? "Nearly done") : plural(jobs.length, "job")}
            </span>
          </span>
        </button>
      )}
    <ul aria-label="Todos" className="flex flex-col gap-2">
      {rows.map((todo) => (
        <li key={todo.id} className="flex items-center gap-3 rounded-2xl bg-card p-2 shadow-sm">
          <img src={todo.icon} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl bg-peach-100" />
          <div className="min-w-0 flex-1">
            <p className="font-rounded font-bold leading-tight">{todo.title}</p>
            <p className="text-sm text-bark/70">{todo.detail}</p>
          </div>
          <button
            type="button"
            aria-label={`${todo.button}: ${todo.title}`}
            disabled={todo.job !== undefined && (!fresh || running !== null)}
            onClick={() => void tap(todo)}
            className="min-h-11 min-w-20 shrink-0 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
          >
            {running === todo.id ? "Working…" : todo.button}
          </button>
        </li>
      ))}
    </ul>
    </div>
  );
}
