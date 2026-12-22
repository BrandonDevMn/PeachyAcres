import { nameFor } from "../shared/items";
import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { RECIPES, WORKBENCH_COST, missingFor, partsOf, recipeFor } from "../game/crafting";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import type { CraftCost, CraftResponse, WorkbenchBuildResponse, WorkbenchResponse } from "../shared/types";
import { backpack, take } from "./barns";
import { statColumns } from "./energy-action";
import { pickIfFirst, toolsAfter } from "./tools";

// The workbench, docs/design/crafting.md, at /api/v1/me/workbench. Walter builds it once; crafts
// happen at it. Each change is one D1 batch whose first statement checks everything and leaves a mark
// the rest look for, so two taps at once never pay twice or spend what isn't there.

const hasWorkbench = async (c: Context<AuthEnv>, farmId: string) => (await c.env.DB.prepare("select 1 from workbenches where farm_id = ?").bind(farmId).first()) !== null;
const characterOf = (c: Context<AuthEnv>, farmId: string) => c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
const view = (built: boolean): WorkbenchResponse => ({ built, cost: WORKBENCH_COST, recipes: [...RECIPES] });

/** SQL: the Bag (?1's) holds all of a cost. The ids and amounts are ours, never a request's. */
const hasAll = (cost: CraftCost) => partsOf(cost).map(([id, n]) => `exists (select 1 from inventory where farm_id = ?1 and item_id = '${id}' and quantity >= ${n})`).join(" and ");
/** Take all of a cost, only if this request's mark is there. */
const takeAll = (c: Context<AuthEnv>, farmId: string, mark: string, cost: CraftCost, when: string) => partsOf(cost).flatMap(([id, n]) => take(c, farmId, mark, id, n, when));

/** "You need 3 more Stone, 1 more Peachies.", or null with enough. */
async function shortOf(c: Context<AuthEnv>, farmId: string, cost: CraftCost): Promise<string | null> {
  const have = Object.fromEntries((await backpack(c, farmId)).map((i) => [i.itemId, i.quantity]));
  const missing = missingFor(have, cost);
  return missing.length ? `You need ${missing.map((m) => `${m.missing} more ${nameFor(m.itemId, m.missing)}`).join(", ")}.` : null;
}

export function workbenchRoutes(now: () => number) {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => c.json(view(await hasWorkbench(c, c.get("farmId")))));

  // CRAFT-1, CRAFT-2: one each.
  routes.post("/", async (c) => {
    const farmId = c.get("farmId");
    if (!(await characterOf(c, farmId))) return apiError(c, 404, "not_found", "No character yet");
    const mark = randomToken();
    const [built] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into workbenches (farm_id, id, built_at) select ?1, ?2, ?3 where ${hasAll(WORKBENCH_COST)}
         on conflict (farm_id) do nothing`,
      ).bind(farmId, mark, now()),
      ...takeAll(c, farmId, mark, WORKBENCH_COST, "exists (select 1 from workbenches where farm_id = ?1 and id = ?2)"),
    ]);
    if (!built!.meta.changes) {
      if (await hasWorkbench(c, farmId)) return apiError(c, 409, "already_have", "You already have a workbench.");
      return apiError(c, 409, "not_enough", (await shortOf(c, farmId, WORKBENCH_COST)) ?? "You don't have enough.");
    }
    const body: WorkbenchBuildResponse = { ...view(true), items: await backpack(c, farmId) };
    return c.json(body, 201);
  });

  // CRAFT-4 to CRAFT-6: the workbench takes this craft's mark only with the materials and the energy there.
  routes.post("/crafts", async (c) => {
    const input = (await c.req.json().catch(() => null)) as { itemId?: unknown } | null;
    const recipe = recipeFor(input?.itemId);
    if (!recipe) return apiError(c, 400, "bad_request", "No such recipe");
    const farmId = c.get("farmId");
    const mark = randomToken();
    const mine = "exists (select 1 from workbenches where farm_id = ?1 and craft_mark = ?2)";
    const [, spent] = await c.env.DB.batch<Record<string, number>>([
      c.env.DB.prepare(
        `update workbenches set craft_mark = ?2 where farm_id = ?1 and ${hasAll(recipe.needs)}
           and exists (select 1 from characters where farm_id = ?1 and energy >= ?3)`,
      ).bind(farmId, mark, recipe.energy),
      c.env.DB.prepare(`update characters set energy = energy - ?3 where farm_id = ?1 and ${mine} returning *`).bind(farmId, mark, recipe.energy),
      ...takeAll(c, farmId, mark, recipe.needs, mine),
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity) select ?1, ?3, 1 where ${mine}
         on conflict (farm_id, item_id) do update set quantity = quantity + 1`,
      ).bind(farmId, mark, recipe.itemId),
    ]);
    const row = spent!.results[0];
    if (!row) {
      if (!(await hasWorkbench(c, farmId))) return apiError(c, 409, "no_workbench", "You need a workbench. Walter Wall builds them.");
      const short = await shortOf(c, farmId, recipe.needs);
      return short ? apiError(c, 409, "not_enough", short) : apiError(c, 409, "too_tired", `You need ${recipe.energy} energy to craft.`);
    }
    await pickIfFirst(c, farmId, recipe.itemId); // CRAFT-5, SKILL-13
    const body: CraftResponse = {
      itemId: recipe.itemId,
      stats: toStats(statColumns(row), c.get("realMonth")),
      items: await backpack(c, farmId),
      ...(await toolsAfter(c, farmId)),
    };
    return c.json(body);
  });

  return routes;
}
