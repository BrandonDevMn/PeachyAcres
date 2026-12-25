import { balance } from "@shared/balance";
import { cropsFor } from "@shared/crops";
import type { InventoryItem, ItemId } from "@shared/items";
import { type OwnedTool, type ToolKind, toolInfo } from "@shared/tools";
import type { AlchemyResponse, CreameriesResponse, DogsResponse, JobsResponse, Month, PlotsResponse, SmeltersResponse } from "@shared/types";
import type { BuildingView } from "./components/BarnsScreen";
import { asPicked, canLoad, type MachineKind } from "./components/MachinesScreen";
import { ALCHEMY } from "./components/AlchemyScreen";
import { CREAMERY } from "./components/CreameryScreen";
import { canCost } from "./components/FieldScreen";
import { seedsOf } from "./components/SeedChoice";
import { SMELTER } from "./components/SmeltersScreen";
import { totalOf } from "./home";
import { animalIcon, fieldIcon, itemIcon, menuIcon } from "./icons";
import type { Page } from "./menus";
import { energyFor, inUse, ownsAny, ownInfo } from "./myTools";

// What's worth doing now, docs/ux/todos.md: worked out from what the server last said. The server still
// decides everything when a button is tapped.

/** The jobs a row's button does right there (TODO-4). */
export type TodoJob =
  | { kind: "fill"; where: "barns" | "coops" | "dogs"; count: number }
  | { kind: "collect"; where: "barns" | "coops"; count: number }
  | { kind: "harvest" }
  | { kind: "water" }
  | { kind: "take"; from: "smelters" | "creameries" | "alchemy" }
  | { kind: "send" };

export interface Todo {
  id: string;
  icon: string;
  title: string;
  detail: string;
  button: string;
  /** One or the other: a job done here, or a page to open. */
  job?: TodoJob;
  /** How many the job covers now; 0 when there's no energy for any. */
  covers?: number;
  go?: Page;
}

/** What the game knows; null for what it hasn't read, or couldn't. */
export interface Farm {
  energy: number;
  month: Month;
  items: readonly InventoryItem[] | null;
  tools: readonly OwnedTool[] | null;
  plots: PlotsResponse | null;
  barns: readonly BuildingView[] | null;
  coops: readonly BuildingView[] | null;
  dogs: DogsResponse | null;
  smelters: SmeltersResponse | null;
  creameries: CreameriesResponse | null;
  alchemy: AlchemyResponse | null;
  jobs: JobsResponse | null;
  /** The open places. */
  places: { page: "pond" | "tunnel" | "woodland" | "delving"; id: Parameters<typeof menuIcon>[0]; name: string }[];
}

const A = balance.animals;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** FARMUI-4: "4 cows", or "3 of 5 cows" when that's all they can pay for. */
const some = (can: number, all: number, one: string, many?: string) => (can < all ? `${can} of ${plural(all, one, many)}` : plural(all, one, many));

/** TODO-6: the five tools with a free one, and who gives it. */
const STARTERS: { kind: ToolKind; title: string; button: string; go: Page; from: string }[] = [
  { kind: "fishing-pole", title: "Get your free Fishing pole", button: "Visit Gill", go: "gill", from: "You need one to fish" },
  { kind: "pickaxe", title: "Get your free Pickaxe", button: "Visit Rocky", go: "rocky", from: "You need one to mine" },
  { kind: "axe", title: "Get your free Axe", button: "Visit Walter", go: "walter", from: "You need one to forage" },
  { kind: "watering-can", title: "Get your free Watering can", button: "Visit Petunia", go: "petunia", from: "You need one for crops" },
  { kind: "sword", title: "Get your free Sword", button: "Visit Marnie", go: "marnie", from: "You need one to delve" },
];
const GATHER = {
  pond: { words: "Fish at", tool: "fishing-pole", each: "a go" },
  tunnel: { words: "Mine in", tool: "pickaxe", each: "a go" },
  woodland: { words: "Forage in", tool: "axe", each: "a go" },
  delving: { words: "Delve in", tool: "sword", each: "an attack" },
} as const;

/** MISC-18: without Delving a Sword is for the mine's bosses. */
const SWORD_FOR_BOSSES = "You need one to fight";

export function todosFor(farm: Farm): Todo[] {
  // TODO-2
  if (farm.energy < balance.todos.sleepBelow) {
    return [{ id: "sleep", icon: menuIcon("sleep"), title: "Get some sleep", detail: "You're low on energy", button: "Go", go: "sleep" }];
  }
  return rowsFor(farm);
}

/** TODO-8: the jobs Handle all can do now, in the rows' order. Once started it goes on below `sleepBelow`: some cost 1 energy. */
export const jobsFor = (farm: Farm): (Todo & { job: TodoJob })[] => rowsFor(farm).filter((t): t is Todo & { job: TodoJob } => t.job !== undefined && (t.covers ?? 0) > 0);

function rowsFor(farm: Farm): Todo[] {
  const { energy, items, tools } = farm;
  const rows: Todo[] = [];
  const have = (id: ItemId) => items?.find((i) => i.itemId === id)?.quantity ?? 0;

  for (const { kind, from, ...row } of STARTERS) {
    if (ownsAny(kind, tools) === false) rows.push({ id: `get-${kind}`, icon: itemIcon(kind), detail: kind === "sword" && !farm.places.some((p) => p.page === "delving") ? SWORD_FOR_BOSSES : from, ...row });
  }

  // Troughs first, so tomorrow's milk and eggs are safe (TODO-3). DOG-9: a kennel with no dogs isn't filled.
  const kennels = farm.dogs?.kennels.filter((k) => k.dogs.some(Boolean)) ?? [];
  const troughs = [
    { where: "barns", title: "Fill the barn troughs", icon: menuIcon("barns"), empty: farm.barns?.filter((b) => b.trough === 0).length ?? 0 },
    { where: "coops", title: "Fill the coop troughs", icon: menuIcon("coops"), empty: farm.coops?.filter((b) => b.trough === 0).length ?? 0 },
    { where: "dogs", title: "Fill the kennel troughs", icon: menuIcon("kennels"), empty: kennels.filter((k) => !k.trough).length },
  ] as const;
  for (const { where, title, icon, empty } of troughs) {
    if (empty === 0 || !items) continue;
    const count = Math.min(empty, Math.floor(have("feed") / A.troughFeed), Math.floor(energy / A.fillEnergy));
    rows.push(
      count === 0
        ? { id: `fill-${where}`, icon, title, detail: "You need Feed", button: "Visit Daisy", go: "daisy" }
        : { id: `fill-${where}`, icon, title, detail: `${some(count, empty, "trough")} · ${count * A.troughFeed} Feed · ${count * A.fillEnergy} energy`, button: "Fill all", covers: count, job: { kind: "fill", where, count } },
    );
  }

  /** TODO-5: a row that needs the Milk pail: none, none picked, or how many it covers. */
  const withPail = (base: { id: string; icon: string; title: string }, page: Page, ready: (uses: number, each: number) => Todo) => {
    const pail = inUse("milk-pail", tools);
    if (pail) rows.push(ready(pail.usesLeft, energyFor("milk-pail", tools)));
    else if (ownsAny("milk-pail", tools) === false) rows.push({ ...base, detail: "You need a Milk pail", button: "Visit Daisy", go: "daisy" });
    else if (tools) rows.push({ ...base, detail: "Pick a Milk pail to use", button: "Go", go: page });
  };
  const unfedNote = (n: number) => (n > 0 ? ` · ${n} not fed` : "");
  const animals = [
    { where: "barns", list: farm.barns, one: "cow", title: "Milk the cows", button: "Milk all", icon: animalIcon("cow") },
    { where: "coops", list: farm.coops, one: "chicken", title: "Gather the eggs", button: "Gather all", icon: animalIcon("chicken") },
  ] as const;
  for (const { where, list, one, title, button, icon } of animals) {
    const waiting = (list ?? []).flatMap((b) => b.slots).filter((a) => a !== null && !a.done);
    if (waiting.length === 0) continue;
    const base = { id: `collect-${where}`, icon, title };
    withPail(base, where, (uses, each) => {
      const count = Math.min(waiting.length, uses, Math.floor(energy / each));
      return { ...base, detail: `${some(count, waiting.length, one)} · ${count * each} energy${unfedNote(waiting.filter((a) => !a!.fed).length)}`, button, covers: count, job: { kind: "collect", where, count } };
    });
  }

  const field = farm.plots ? totalOf(farm.plots.plots) : null;
  const can = inUse("watering-can", tools);
  /** With no Watering can at all, the free one's row says so (TODO-6). */
  const withCan = (base: { id: string; icon: string; title: string }, waiting: number, each: number, row: { button: string; job: TodoJob }) => {
    if (waiting === 0) return;
    const count = Math.min(waiting, can?.usesLeft ?? 0, Math.floor(energy / each));
    if (count > 0) rows.push({ ...base, detail: `${some(count, waiting, "crop")} · ${count * each} energy`, covers: count, ...row });
    else if (ownsAny("watering-can", tools)) rows.push({ ...base, detail: "Pick a Watering can to use", button: "Go", go: "plots" });
  };
  withCan({ id: "harvest", icon: fieldIcon(`${cropsFor(farm.month)[0]?.id ?? "pumpkin"}-ripe`), title: "Harvest your crops" }, field?.ripe ?? 0, canCost(tools), { button: "Harvest all", job: { kind: "harvest" } });

  const machines = [
    machineRows(SMELTER, farm.smelters, farm, { key: "smelters", page: "smelters", take: "Empty the smelters", load: "Load the smelters", icon: menuIcon("smelters") }),
    machineRows(CREAMERY, farm.creameries, farm, { key: "creameries", page: "creamery", take: "Empty the creameries", load: "Load the creameries", icon: menuIcon("creamery") }),
    machineRows(ALCHEMY, farm.alchemy, farm, { key: "alchemy", page: "alchemy", take: "Take your potions", load: "Brew some potions", icon: menuIcon("alchemy") }),
  ];
  rows.push(...machines.flatMap((m) => m.take));

  const dogs = kennels.flatMap((k) => k.dogs).filter((d) => d !== null && !d.wentToday);
  if (dogs.length > 0) {
    const base = { id: "send", icon: menuIcon("dogs"), title: "Send the dogs on adventures" };
    withPail(base, "dogs", (uses, each) => {
      const count = Math.min(dogs.length, uses, Math.floor(energy / each));
      return { ...base, detail: `${some(count, dogs.length, "dog")} · ${count * each} energy${unfedNote(dogs.filter((d) => !d!.fed).length)}`, button: "Send all", covers: count, job: { kind: "send" } };
    });
  }

  withCan({ id: "water", icon: itemIcon("watering-can"), title: "Water your crops" }, field?.thirsty ?? 0, canCost(tools), { button: "Water all", job: { kind: "water" } });

  // TODO-7
  const seeds = items ? cropsFor(farm.month).reduce((n, crop) => n + seedsOf(crop, items), 0) : 0;
  if (field && field.empty > 0 && seeds > 0) {
    rows.push({ id: "plant", icon: fieldIcon("soil"), title: "Plant some seeds", detail: `${plural(field.empty, "empty slot")} · ${plural(seeds, "seed")}`, button: "Go", go: "plots" });
  }
  rows.push(...machines.flatMap((m) => m.load));
  const done = farm.jobs?.jobs.filter((j) => have(j.itemId) >= j.quantity).length ?? 0;
  if (done > 0) rows.push({ id: "jobs", icon: menuIcon("news-board"), title: done === 1 ? "Finish a job" : "Finish your jobs", detail: `You have everything for ${done}`, button: "Go", go: "news" });

  for (const { page, id, name } of farm.places) {
    const { words, tool, each } = GATHER[page];
    const using = inUse(tool, tools);
    rows.push({ id: page, icon: menuIcon(id), title: `${words} ${name}`, detail: using ? `${ownInfo(using).energyPerGo} energy ${each}` : "You need the tool first", button: "Go", go: page });
  }
  return rows;
}

function machineRows<State extends object>(
  kind: MachineKind<State>,
  state: State | null,
  { energy, items }: Farm,
  words: { key: "smelters" | "creameries" | "alchemy"; page: Page; take: string; load: string; icon: string },
): { take: Todo[]; load: Todo[] } {
  const all = state ? kind.machinesOf(state) : [];
  const ready = all.filter((m) => m.ready).length;
  const empty = all.filter((m) => !m.load).length;
  const count = Math.min(ready, Math.floor(energy / kind.energy.takeEnergy));
  const loads = items && empty > 0 ? Math.max(...kind.recipes.map((r) => canLoad(asPicked(r, items), empty, items, energy, kind.energy.loadEnergy))) : 0;
  return {
    take: ready > 0 ? [{ id: `take-${words.key}`, icon: words.icon, title: words.take, detail: `${some(count, ready, "ready", "ready")} · ${count * kind.energy.takeEnergy} energy`, button: "Take all", covers: count, job: { kind: "take", from: words.key } }] : [],
    load: loads > 0 ? [{ id: `load-${words.key}`, icon: words.icon, title: words.load, detail: `${empty} empty`, button: "Go", go: words.page }] : [],
  };
}
