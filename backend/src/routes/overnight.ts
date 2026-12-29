import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { standCost } from "../game/alchemy";
import { creameryCost } from "../game/creameries";
import { isReady, smelterCost } from "../game/smelting";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { potionNeeds, potionOf } from "../shared/alchemy";
import { balance } from "../shared/balance";
import { dairyNeeds, dairyOf } from "../shared/creameries";
import type { InventoryItem, ItemId } from "../shared/items";
import { type OreId, ingotOf, oreOf, smeltNeeds } from "../shared/smelting";
import type { AlchemyResponse, CraftCost, CreameriesResponse, CreameryView, SmelterView, SmeltersResponse, StandView } from "../shared/types";
import { backpack } from "./barns";
import { statColumns } from "./energy-action";
import { hasAll, shortOf, takeAll } from "./workbench";

// Machines that work overnight: smelters (docs/design/smelters.md, at /api/v1/me/smelters), creameries
// (docs/design/creameries.md, at /api/v1/me/creameries) and alchemy stands (docs/design/alchemy.md, at /api/v1/me/alchemy). A recipe's things go in, and the next day
// what it makes comes out. Each machine is worked by its own few statements, whose first one checks
// everything and leaves a mark the rest look for, so two taps at once never pay or get twice.

interface Row {
  number: number;
  /** What names the load: an ore, or what a creamery makes; null when empty. */
  load: string | null;
  loaded_day: number | null;
}

/** What differs between the machines. The table and column names go into the SQL, so they're only ever these. */
interface Machine<View extends object> {
  table: "smelters" | "creameries" | "alchemy_stands";
  /** The column that names the load. */
  column: "ore" | "making";
  /** The machine's number in a request, and its name in a sentence. */
  one: "smelter" | "creamery" | "stand";
  /** More than one, in a sentence. */
  many: string;
  /** The load's name in a request. */
  loadField: "ore" | "makes";
  /** Where what it made is taken out. */
  takePath: "/ingots" | "/products" | "/potions";
  costOf: (n: number) => CraftCost;
  /** What a load becomes, or null for anything that isn't one. */
  productOf: (load: unknown) => ItemId | null;
  /** What a load takes, with the player's pick when there's one to make (ALCH-3); null for a pick that can't go in. */
  needsOf: (load: string, pick?: unknown) => CraftCost | null;
  energy: { loadEnergy: number; takeEnergy: number };
  wrongLoad: string;
  view: (rows: (Row & { ready: boolean })[], nextCost: CraftCost) => View;
}

const SMELTERS: Machine<SmeltersResponse> = {
  table: "smelters",
  column: "ore",
  one: "smelter",
  many: "smelters",
  loadField: "ore",
  takePath: "/ingots",
  costOf: smelterCost,
  productOf: ingotOf,
  needsOf: (load) => smeltNeeds(load as OreId),
  energy: balance.smelting,
  wrongLoad: "That can't be smelted",
  view: (rows, nextCost) => ({ smelters: rows.map((r) => ({ smelter: r.number, ore: oreOf(r.load) as SmelterView["ore"], ready: r.ready })), nextCost }),
};

const CREAMERIES: Machine<CreameriesResponse> = {
  table: "creameries",
  column: "making",
  one: "creamery",
  many: "creameries",
  loadField: "makes",
  takePath: "/products",
  costOf: creameryCost,
  productOf: dairyOf,
  needsOf: (load) => dairyNeeds(dairyOf(load)!),
  energy: balance.creamery,
  wrongLoad: "A creamery can't make that",
  view: (rows, nextCost) => ({ creameries: rows.map((r) => ({ creamery: r.number, making: r.load as CreameryView["making"], ready: r.ready })), nextCost }),
};

const STANDS: Machine<AlchemyResponse> = {
  table: "alchemy_stands",
  column: "making",
  one: "stand",
  many: "alchemy stands",
  loadField: "makes",
  takePath: "/potions",
  costOf: standCost,
  productOf: potionOf,
  needsOf: (load, fish) => potionNeeds(potionOf(load)!, fish),
  energy: balance.alchemy,
  wrongLoad: "An alchemy stand can't make that",
  view: (rows, nextCost) => ({ stands: rows.map((r) => ({ stand: r.number, making: r.load as StandView["making"], ready: r.ready })), nextCost }),
};

export const smelterRoutes = () => overnightRoutes(SMELTERS);
export const creameryRoutes = () => overnightRoutes(CREAMERIES);
export const alchemyRoutes = () => overnightRoutes(STANDS);

function overnightRoutes<View extends object>(m: Machine<View>) {
  const { table, column, one, many } = m;
  const Name = one[0]!.toUpperCase() + one.slice(1);
  const S = m.energy;
  /** This request's first statement did its work. */
  const mine = `exists (select 1 from ${table} where farm_id = ?1 and mark = ?2)`;

  async function machinesOf(c: Context<AuthEnv>, farmId: string) {
    const character = await c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
    if (!character) return null;
    const { results } = await c.env.DB.prepare(`select number, ${column} as load, loaded_day from ${table} where farm_id = ? order by number`).bind(farmId).all<Row>();
    return { character, today: character.day_count!, rows: results };
  }
  type Machines = NonNullable<Awaited<ReturnType<typeof machinesOf>>>;
  const view = (s: Machines) => m.view(s.rows.map((r) => ({ ...r, ready: isReady(r.loaded_day, s.today) })), m.costOf(s.rows.length + 1));
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const s = await machinesOf(c, c.get("farmId"));
    return s ? c.json(view(s)) : apiError(c, 404, "not_found", "No character yet");
  });

  // SMELT-1, SMELT-2, CREAM-1, CREAM-2: the next one, named so a repeated tap can't build two.
  routes.post("/", async (c) => {
    const input = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const n = input?.[one];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1) return apiError(c, 400, "bad_request", `Bad ${one}`);
    const farmId = c.get("farmId");
    const s = await machinesOf(c, farmId);
    if (!s) return apiError(c, 404, "not_found", "No character yet");
    if (n > s.rows.length + 1) return apiError(c, 400, "bad_request", `Build the ${many} in order.`);
    const cost = m.costOf(n);
    const mark = randomToken();
    const [built] = await c.env.DB.batch([
      c.env.DB.prepare(`insert into ${table} (farm_id, number, mark) select ?1, ?3, ?2 where ${hasAll(cost)} on conflict (farm_id, number) do nothing`).bind(farmId, mark, n),
      ...takeAll(c, farmId, mark, cost, mine),
    ]);
    const after = (await machinesOf(c, farmId))!;
    if (!built!.meta.changes) {
      if (after.rows.length >= n) return apiError(c, 409, "already_have", `You already have ${Name} ${n}.`);
      return apiError(c, 409, "not_enough", (await shortOf(c, farmId, cost)) ?? "You don't have enough.");
    }
    return c.json({ ...view(after), items: await backpack(c, farmId) }, 201);
  });

  /** The one machine a request names, every one for `all`, or a refusal. */
  async function targetsOf(c: Context<AuthEnv>, input: Record<string, unknown> | null) {
    if (!input || (input.all === true) === (input[one] !== undefined)) return apiError(c, 400, "bad_request", `Name a ${one}, or all.`);
    const s = await machinesOf(c, c.get("farmId"));
    if (!s) return apiError(c, 404, "not_found", "No character yet");
    const rows = input.all ? s.rows : s.rows.filter((r) => r.number === input[one]);
    if (!input.all && rows.length === 0) return apiError(c, 404, "not_found", `No such ${one}`);
    return { s, rows };
  }

  /** What a load or a take answers with; refused when nothing was done after all. */
  async function done(c: Context<AuthEnv>, count: number, got: InventoryItem[]) {
    if (count === 0) return apiError(c, 409, "nothing_to_do", "Something just changed. Try again.");
    const farmId = c.get("farmId");
    const after = (await machinesOf(c, farmId))!;
    return c.json({ ...view(after), count, got, stats: toStats(statColumns(after.character), c.get("realMonth")), items: await backpack(c, farmId) });
  }

  /** Each machine's statements in one batch; which of them did something. */
  async function work<T>(c: Context<AuthEnv>, targets: T[], statementsFor: (t: T, mark: string) => D1PreparedStatement[]): Promise<T[]> {
    const groups = targets.map((t) => statementsFor(t, randomToken()));
    const results = await c.env.DB.batch(groups.flat());
    let at = 0;
    return targets.filter((_, i) => {
      const first = results[at]!;
      at += groups[i]!.length;
      return first.meta.changes > 0;
    });
  }
  const spend = (c: Context<AuthEnv>, mark: string, energy: number) => c.env.DB.prepare(`update characters set energy = energy - ?3 where farm_id = ?1 and ${mine}`).bind(c.get("farmId"), mark, energy);

  // SMELT-3, SMELT-5, CREAM-3, CREAM-5: a recipe's things in.
  routes.post("/loads", async (c) => {
    const input = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (input && !m.productOf(input[m.loadField])) return apiError(c, 400, "bad_request", m.wrongLoad);
    const found = await targetsOf(c, input);
    if (found instanceof Response) return found;
    const what = input![m.loadField] as string;
    const farmId = c.get("farmId");
    const empty = found.rows.filter((r) => !r.load);
    if (empty.length === 0) return apiError(c, 409, "already_full", input!.all ? `You have no empty ${many}.` : `That ${one} is already full.`);
    const cost = m.needsOf(what, input!.with);
    if (!cost) return apiError(c, 400, "bad_request", "That can't go in it");
    const short = await shortOf(c, farmId, cost);
    if (short) return apiError(c, 409, "not_enough", short);
    if (found.s.character.energy! < S.loadEnergy) return apiError(c, 409, "too_tired", `Too tired to load a ${one}.`);
    const loaded = await work(c, empty, (r, mark) => [
      c.env.DB.prepare(
        `update ${table} set ${column} = ?4, loaded_day = (select day_count from characters where farm_id = ?1), mark = ?2 where farm_id = ?1 and number = ?3 and ${column} is null
           and ${hasAll(cost)} and (select energy from characters where farm_id = ?1) >= ?5`,
      ).bind(farmId, mark, r.number, what, S.loadEnergy),
      ...takeAll(c, farmId, mark, cost, mine),
      spend(c, mark, S.loadEnergy),
    ]);
    return done(c, loaded.length, []);
  });

  // SMELT-4, SMELT-5, CREAM-4, CREAM-5: what it made out.
  routes.post(m.takePath, async (c) => {
    const input = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const found = await targetsOf(c, input);
    if (found instanceof Response) return found;
    const farmId = c.get("farmId");
    const ready = found.rows.filter((r) => isReady(r.loaded_day, found.s.today));
    if (ready.length === 0) return apiError(c, 409, "not_ready", "Nothing is ready yet. It takes until the next day.");
    if (found.s.character.energy! < S.takeEnergy) return apiError(c, 409, "too_tired", `Too tired to empty a ${one}.`);
    const emptied = await work(c, ready, (r, mark) => [
      c.env.DB.prepare(
        `update ${table} set ${column} = null, loaded_day = null, mark = ?2 where farm_id = ?1 and number = ?3 and ${column} = ?4 and loaded_day = ?5
           and (select energy from characters where farm_id = ?1) >= ?6`,
      ).bind(farmId, mark, r.number, r.load, r.loaded_day, S.takeEnergy),
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity) select ?1, ?3, 1 where ${mine}
         on conflict (farm_id, item_id) do update set quantity = quantity + 1`,
      ).bind(farmId, mark, m.productOf(r.load)),
      spend(c, mark, S.takeEnergy),
    ]);
    const got = new Map<InventoryItem["itemId"], number>();
    for (const r of emptied) got.set(m.productOf(r.load)!, (got.get(m.productOf(r.load)!) ?? 0) + 1);
    return done(c, emptied.length, [...got].map(([itemId, quantity]) => ({ itemId, quantity })));
  });

  return routes;
}
