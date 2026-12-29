import { nameFor } from "../shared/items";
import { toolInfo } from "../shared/tools";
import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { DISHES, KITCHEN_COST, MAGIC_COST, SCROLLS, RECIPES, WORKBENCH_COST, missingFor, countOf, needsWith, partsOf } from "../game/crafting";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import type { CraftCost, CraftResponse, ErrorCode, RecipeView, WorkbenchBuildResponse, WorkbenchResponse } from "../shared/types";
import { backpack, take } from "./barns";
import { statColumns } from "./energy-action";
import { pickIfFirst, toolsAfter } from "./tools";

// The workbench, docs/design/crafting.md, at /api/v1/me/workbench, and the kitchen, docs/design/kitchen.md,
// at /api/v1/me/kitchen, and the magic table's scrolls and runes, docs/design/magic.md, at /api/v1/me/magic-table (its enchanting is
// routes/magic.ts): one pattern, described three times by PLACES. Each is built once; crafts happen at it.
// Table names come only from PLACES, never from a request. Each change is one D1 batch whose first statement checks everything and leaves a mark
// the rest look for, so two taps at once never pay twice or spend what isn't there.

interface Place {
  table: "workbenches" | "kitchens" | "magic_tables";
  cost: CraftCost;
  recipes: readonly RecipeView[];
  noneCode: ErrorCode;
  none: string;
  already: string;
  /** "You need 10 energy to ${p.verb}." */
  verb: string;
}
export const WORKBENCH: Place = { table: "workbenches", cost: WORKBENCH_COST, recipes: RECIPES, noneCode: "no_workbench", none: "You need a workbench. Walter Wall builds them.", already: "You already have a workbench.", verb: "craft" };
export const KITCHEN: Place = { table: "kitchens", cost: KITCHEN_COST, recipes: DISHES, noneCode: "no_kitchen", none: "You need a kitchen. Walter Wall builds them.", already: "You already have a kitchen.", verb: "cook" };
export const MAGIC_TABLE: Place = { table: "magic_tables", cost: MAGIC_COST, recipes: SCROLLS, noneCode: "no_magic_table", none: "You need a magic table. Brewce Charmwell sells them.", already: "You already have a magic table.", verb: "make that" };

export const isBuilt = async (c: Context<AuthEnv>, farmId: string, p: Place) => (await c.env.DB.prepare(`select 1 from ${p.table} where farm_id = ?`).bind(farmId).first()) !== null;
const characterOf = (c: Context<AuthEnv>, farmId: string) => c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
const view = (p: Place, built: boolean): WorkbenchResponse => ({ built, cost: p.cost, recipes: [...p.recipes] });

/** SQL: the Bag (?1's) holds all of a cost. The ids and amounts are ours, never a request's. */
export const hasAll = (cost: CraftCost) => partsOf(cost).map(([id, n]) => `exists (select 1 from inventory where farm_id = ?1 and item_id = '${id}' and quantity >= ${n})`).join(" and ");
/** Take all of a cost, only if this request's mark is there. */
export const takeAll = (c: Context<AuthEnv>, farmId: string, mark: string, cost: CraftCost, when: string) => partsOf(cost).flatMap(([id, n]) => take(c, farmId, mark, id, n, when));

/** "You need 3 more Stone, 1 more Peachies.", or null with enough. */
export async function shortOf(c: Context<AuthEnv>, farmId: string, cost: CraftCost): Promise<string | null> {
  const have = Object.fromEntries((await backpack(c, farmId)).map((i) => [i.itemId, i.quantity]));
  const missing = missingFor(have, cost);
  return missing.length ? `You need ${missing.map((m) => `${m.missing} more ${nameFor(m.itemId, m.missing)}`).join(", ")}.` : null;
}

export function craftingRoutes(p: Place, now: () => number) {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => c.json(view(p, await isBuilt(c, c.get("farmId"), p))));

  // CRAFT-1, CRAFT-2, COOK-1: one each.
  routes.post("/", async (c) => {
    const farmId = c.get("farmId");
    if (!(await characterOf(c, farmId))) return apiError(c, 404, "not_found", "No character yet");
    const mark = randomToken();
    const [built] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into ${p.table} (farm_id, id, built_at) select ?1, ?2, ?3 where ${hasAll(p.cost)}
         on conflict (farm_id) do nothing`,
      ).bind(farmId, mark, now()),
      ...takeAll(c, farmId, mark, p.cost, `exists (select 1 from ${p.table} where farm_id = ?1 and id = ?2)`),
    ]);
    if (!built!.meta.changes) {
      if (await isBuilt(c, farmId, p)) return apiError(c, 409, "already_have", p.already);
      return apiError(c, 409, "not_enough", (await shortOf(c, farmId, p.cost)) ?? "You don't have enough.");
    }
    const body: WorkbenchBuildResponse = { ...view(p, true), items: await backpack(c, farmId) };
    return c.json(body, 201);
  });

  // CRAFT-4 to CRAFT-6, COOK-3: the place takes this craft's mark only with the materials and the energy there.
  routes.post("/crafts", async (c) => {
    const input = (await c.req.json().catch(() => null)) as { itemId?: unknown; with?: unknown; quantity?: unknown } | null;
    const recipe = p.recipes.find((r) => r.itemId === input?.itemId);
    if (!recipe) return apiError(c, 400, "bad_request", "No such recipe");
    const count = countOf(recipe, input?.quantity); // CRAFT-9
    if (!count) return apiError(c, 400, "bad_request", "You can't make that many at once");
    const needs = needsWith(recipe, input?.with, count); // COOK-2, MAGIC-11
    if (!needs) return apiError(c, 400, "bad_request", "That can't go in it");
    const farmId = c.get("farmId");
    const mark = randomToken();
    const mine = `exists (select 1 from ${p.table} where farm_id = ?1 and craft_mark = ?2)`;
    const [, spent] = await c.env.DB.batch<Record<string, number>>([
      c.env.DB.prepare(
        `update ${p.table} set craft_mark = ?2 where farm_id = ?1 and ${hasAll(needs)}
           and exists (select 1 from characters where farm_id = ?1 and energy >= ?3)`,
      ).bind(farmId, mark, recipe.energy),
      c.env.DB.prepare(`update characters set energy = energy - ?3 where farm_id = ?1 and ${mine} returning *`).bind(farmId, mark, recipe.energy),
      ...takeAll(c, farmId, mark, needs, mine),
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity) select ?1, ?3, ?4 where ${mine}
         on conflict (farm_id, item_id) do update set quantity = quantity + ?4`,
      ).bind(farmId, mark, recipe.itemId, count),
    ]);
    const row = spent!.results[0];
    if (!row) {
      if (!(await isBuilt(c, farmId, p))) return apiError(c, 409, p.noneCode, p.none);
      const short = await shortOf(c, farmId, needs);
      return short ? apiError(c, 409, "not_enough", short) : apiError(c, 409, "too_tired", `You need ${recipe.energy} energy to ${p.verb}.`);
    }
    if (toolInfo(recipe.itemId)) await pickIfFirst(c, farmId, recipe.itemId); // CRAFT-5, SKILL-13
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
