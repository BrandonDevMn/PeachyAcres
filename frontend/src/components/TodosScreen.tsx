import type { InventoryItem } from "@shared/items";
import { itemName } from "@shared/items";
import type { CreameriesResponse, DogsResponse, JobsResponse, Month, PlayerStats, PlotsResponse, SmeltersResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { type Answer, fieldAll, fillKennelTrough, getDogs, getPlots, sendAllDogs } from "../api";
import { itemIcon } from "../icons";
import { known, onKnown, remember } from "../known";
import type { Page } from "../menus";
import { useMyTools } from "../myTools";
import { type Farm, type Todo, type TodoJob, todosFor } from "../todos";
import { BARNS, type BuildingView, COOPS, workEvery } from "./BarnsScreen";
import { CREAMERY } from "./CreameryScreen";
import { rememberField } from "./FieldScreen";
import type { MachineKind } from "./MachinesScreen";
import { SMELTER } from "./SmeltersScreen";
import type { Toast } from "./Toasts";

// Where the game opens, docs/ux/todos.md (TODO): what's worth doing now, most of it done with one tap.

/** What a done job says and changes. */
interface Done {
  toasts: Toast[];
  stats?: PlayerStats;
  items?: InventoryItem[];
}
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const refusal = (message: string): Done => ({ toasts: [{ text: message }] });

/** TODO-4: do it, as the page's own bulk button would, and keep what the farm looks like after. */
async function perform(job: TodoJob): Promise<Done> {
  switch (job.kind) {
    case "fill":
      if (job.where === "dogs") return fillKennels(job.count);
      return building(job.where, "fill", job.count);
    case "collect":
      return building(job.where, "collect", job.count);
    case "harvest":
    case "water": {
      const answer = await fieldAll(job.kind);
      if (answer.kind !== "done") {
        remember("plots", await getPlots());
        return refusal(answer.message);
      }
      const { plots, items, stats, slots, crops } = answer.result;
      plots.forEach((p) => rememberField(p.plot, p.slots));
      remember("plots", { plots: plots.map(({ slots: _, ...counts }) => counts), nextPrice: known<PlotsResponse>("plots")?.nextPrice ?? 0 });
      return { stats, items, toasts: [{ text: job.kind === "harvest" ? `Harvested ${plural(crops, "crop")}` : `Watered ${plural(slots, "plant")}` }] };
    }
    case "take":
      return job.from === "smelters" ? takeAll(SMELTER) : takeAll(CREAMERY);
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
        toasts: finds.length ? finds.map((f) => ({ icon: itemIcon(f.itemId), text: `+${f.quantity} ${itemName(f.itemId)}` })) : [{ text: "The dogs are back. No finds this time." }],
      };
    }
  }
}

async function building(where: "barns" | "coops", action: "fill" | "collect", count: number): Promise<Done> {
  const kind = where === "barns" ? BARNS : COOPS;
  const { stats, items, products, done, refused } = await workEvery(kind, known<BuildingView[]>(kind.plural) ?? [], action, count);
  await kind.read(); // remembers it
  const said: Toast = action === "fill" ? { text: `Filled ${plural(done, "trough")}` } : products ? { icon: kind.productIcon, text: `+${products} ${kind.productName}` } : { text: kind.gotNone };
  return { stats, items, toasts: [...(done ? [said] : []), ...(refused ? [{ text: refused }] : [])] };
}

async function fillKennels(count: number): Promise<Done> {
  const empty = (known<DogsResponse>("dogs")?.kennels ?? []).filter((k) => !k.trough && k.dogs.some(Boolean)).slice(0, count);
  const after: Done = { toasts: [] };
  let filled = 0;
  for (const k of empty) {
    const answer = await fillKennelTrough(k.kennel);
    if (answer.kind === "refused") {
      remember("dogs", await getDogs());
      after.toasts.push({ text: answer.message });
      break;
    }
    filled += 1;
    remember("dogs", answer.answer);
    after.stats = answer.answer.stats;
    after.items = answer.answer.items;
  }
  if (filled) after.toasts.unshift({ text: `Filled ${plural(filled, "trough")}` });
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
  return { stats, items, toasts: got.map((g) => ({ icon: itemIcon(g.itemId), text: `+${g.quantity} ${itemName(g.itemId)}` })) };
}

export default function TodosScreen({
  stats,
  month,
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

  const rows = todosFor({
    energy: stats?.energy.current ?? Infinity,
    month,
    items,
    tools,
    plots: known<PlotsResponse>("plots"),
    barns: known<BuildingView[]>("barns"),
    coops: known<BuildingView[]>("coops"),
    dogs: known<DogsResponse>("dogs"),
    smelters: known<SmeltersResponse>("smelters"),
    creameries: known<CreameriesResponse>("creameries"),
    jobs: known<JobsResponse>("jobs"),
    places,
  });

  const tap = async (todo: Todo) => {
    if (todo.go) return onGo(todo.go);
    if (running || !todo.job) return;
    setRunning(todo.id);
    try {
      const done = await perform(todo.job);
      if (done.stats) onStats(done.stats);
      if (done.items) onItems(done.items);
      done.toasts.forEach((t) => onToast(t));
      setRunning(null);
    } catch {
      onOffline();
    }
  };

  return (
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
  );
}
