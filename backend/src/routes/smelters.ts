import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { isReady, smelterCost } from "../game/smelting";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import type { InventoryItem } from "../shared/items";
import { type OreId, ingotOf, smeltNeeds } from "../shared/smelting";
import type { SmelterBuildResponse, SmelterWorkResponse, SmeltersResponse } from "../shared/types";
import { backpack } from "./barns";
import { statColumns } from "./energy-action";
import { hasAll, shortOf, takeAll } from "./workbench";

// Smelters, docs/design/smelters.md, at /api/v1/me/smelters. Walter builds them; an ore and a Coal (or Oak
// Wood) go in, and the next day an ingot (or a Coal) comes out. Each smelter is worked by its own few statements, whose first one
// checks everything and leaves a mark the rest look for, so two taps at once never pay or get twice.

const S = balance.smelting;

interface Row {
  number: number;
  ore: OreId | null;
  loaded_day: number | null;
}

async function smeltersOf(c: Context<AuthEnv>, farmId: string) {
  const character = await c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
  if (!character) return null;
  const { results } = await c.env.DB.prepare("select number, ore, loaded_day from smelters where farm_id = ? order by number").bind(farmId).all<Row>();
  return { character, today: character.day_count!, rows: results };
}
type Smelters = NonNullable<Awaited<ReturnType<typeof smeltersOf>>>;

const view = (s: Smelters): SmeltersResponse => ({
  smelters: s.rows.map((r) => ({ smelter: r.number, ore: r.ore, ready: isReady(r.loaded_day, s.today) })),
  nextCost: smelterCost(s.rows.length + 1),
});

export function smelterRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const s = await smeltersOf(c, c.get("farmId"));
    return s ? c.json(view(s)) : apiError(c, 404, "not_found", "No character yet");
  });

  // SMELT-1, SMELT-2: the next one, named so a repeated tap can't build two.
  routes.post("/", async (c) => {
    const input = (await c.req.json().catch(() => null)) as { smelter?: unknown } | null;
    const n = input?.smelter;
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1) return apiError(c, 400, "bad_request", "Bad smelter");
    const farmId = c.get("farmId");
    const s = await smeltersOf(c, farmId);
    if (!s) return apiError(c, 404, "not_found", "No character yet");
    if (n > s.rows.length + 1) return apiError(c, 400, "bad_request", "Build the smelters in order.");
    const cost = smelterCost(n);
    const mark = randomToken();
    const [built] = await c.env.DB.batch([
      c.env.DB.prepare(`insert into smelters (farm_id, number, mark) select ?1, ?3, ?2 where ${hasAll(cost)} on conflict (farm_id, number) do nothing`).bind(farmId, mark, n),
      ...takeAll(c, farmId, mark, cost, "exists (select 1 from smelters where farm_id = ?1 and mark = ?2)"),
    ]);
    const after = (await smeltersOf(c, farmId))!;
    if (!built!.meta.changes) {
      if (after.rows.length >= n) return apiError(c, 409, "already_have", `You already have Smelter ${n}.`);
      return apiError(c, 409, "not_enough", (await shortOf(c, farmId, cost)) ?? "You don't have enough.");
    }
    const body: SmelterBuildResponse = { ...view(after), items: await backpack(c, farmId) };
    return c.json(body, 201);
  });

  /** The one smelter a request names, every one for `all`, or a refusal. */
  async function targetsOf(c: Context<AuthEnv>, input: { smelter?: unknown; all?: unknown } | null) {
    if (!input || (input.all === true) === (input.smelter !== undefined)) return apiError(c, 400, "bad_request", "Name a smelter, or all.");
    const s = await smeltersOf(c, c.get("farmId"));
    if (!s) return apiError(c, 404, "not_found", "No character yet");
    const rows = input.all ? s.rows : s.rows.filter((r) => r.number === input.smelter);
    if (!input.all && rows.length === 0) return apiError(c, 404, "not_found", "No such smelter");
    return { s, rows };
  }

  /** What a load or a take answers with; refused when nothing was done after all. */
  async function done(c: Context<AuthEnv>, count: number, got: InventoryItem[]) {
    if (count === 0) return apiError(c, 409, "nothing_to_do", "Something just changed. Try again.");
    const farmId = c.get("farmId");
    const after = (await smeltersOf(c, farmId))!;
    const body: SmelterWorkResponse = { ...view(after), count, got, stats: toStats(statColumns(after.character), c.get("realMonth")), items: await backpack(c, farmId) };
    return c.json(body);
  }

  /** Each smelter's statements in one batch; which of them did something. */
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
  const mine = "exists (select 1 from smelters where farm_id = ?1 and mark = ?2)";
  const spend = (c: Context<AuthEnv>, mark: string, energy: number) => c.env.DB.prepare(`update characters set energy = energy - ?3 where farm_id = ?1 and ${mine}`).bind(c.get("farmId"), mark, energy);

  // SMELT-3, SMELT-5: a recipe's things in.
  routes.post("/loads", async (c) => {
    const input = (await c.req.json().catch(() => null)) as { ore?: unknown; smelter?: unknown; all?: unknown } | null;
    if (input && !ingotOf(input.ore)) return apiError(c, 400, "bad_request", "That can't be smelted");
    const found = await targetsOf(c, input);
    if (found instanceof Response) return found;
    const ore = input!.ore as OreId;
    const farmId = c.get("farmId");
    const empty = found.rows.filter((r) => !r.ore);
    if (empty.length === 0) return apiError(c, 409, "already_full", input!.all ? "You have no empty smelters." : "That smelter is already full.");
    const cost = smeltNeeds(ore);
    const short = await shortOf(c, farmId, cost);
    if (short) return apiError(c, 409, "not_enough", short);
    if (found.s.character.energy! < S.loadEnergy) return apiError(c, 409, "too_tired", "Too tired to load a smelter.");
    const loaded = await work(c, empty, (r, mark) => [
      c.env.DB.prepare(
        `update smelters set ore = ?4, loaded_day = (select day_count from characters where farm_id = ?1), mark = ?2 where farm_id = ?1 and number = ?3 and ore is null
           and ${hasAll(cost)} and (select energy from characters where farm_id = ?1) >= ?5`,
      ).bind(farmId, mark, r.number, ore, S.loadEnergy),
      ...takeAll(c, farmId, mark, cost, mine),
      spend(c, mark, S.loadEnergy),
    ]);
    return done(c, loaded.length, []);
  });

  // SMELT-4, SMELT-5: the ingots out.
  routes.post("/ingots", async (c) => {
    const input = (await c.req.json().catch(() => null)) as { smelter?: unknown; all?: unknown } | null;
    const found = await targetsOf(c, input);
    if (found instanceof Response) return found;
    const farmId = c.get("farmId");
    const ready = found.rows.filter((r) => isReady(r.loaded_day, found.s.today));
    if (ready.length === 0) return apiError(c, 409, "not_ready", "Nothing is ready yet. It takes until the next day.");
    if (found.s.character.energy! < S.takeEnergy) return apiError(c, 409, "too_tired", "Too tired to empty a smelter.");
    const emptied = await work(c, ready, (r, mark) => [
      c.env.DB.prepare(
        `update smelters set ore = null, loaded_day = null, mark = ?2 where farm_id = ?1 and number = ?3 and ore = ?4 and loaded_day = ?5
           and (select energy from characters where farm_id = ?1) >= ?6`,
      ).bind(farmId, mark, r.number, r.ore, r.loaded_day, S.takeEnergy),
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity) select ?1, ?3, 1 where ${mine}
         on conflict (farm_id, item_id) do update set quantity = quantity + 1`,
      ).bind(farmId, mark, ingotOf(r.ore)),
      spend(c, mark, S.takeEnergy),
    ]);
    const got = new Map<InventoryItem["itemId"], number>();
    for (const r of emptied) got.set(ingotOf(r.ore)!, (got.get(ingotOf(r.ore)!) ?? 0) + 1);
    return done(c, emptied.length, [...got].map(([itemId, quantity]) => ({ itemId, quantity })));
  });

  return routes;
}
