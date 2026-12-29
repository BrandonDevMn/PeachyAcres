import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import { type FishId, isFish } from "../shared/fish";
import { nameFor } from "../shared/items";
import type { AquariumChangeResponse, AquariumFish, AquariumResponse } from "../shared/types";
import { backpack, take } from "./barns";
import { hasAll, shortOf, takeAll } from "./workbench";

// The aquarium, docs/design/aquarium.md, at /api/v1/me/aquarium. Each change is one D1 batch whose first statement
// checks everything and leaves a mark the rest look for, as in workbench.ts. There's one tank for now, number 1.

const { cost, capacity } = balance.aquarium;
/** SQL: this request's mark is on ?1's tank. */
const MINE = "exists (select 1 from aquariums where farm_id = ?1 and number = 1 and mark = ?2)";

export async function aquariumOf(c: Context<AuthEnv>, farmId: string): Promise<AquariumResponse> {
  const [tank, fish] = await c.env.DB.batch<AquariumFish>([
    c.env.DB.prepare("select id from aquariums where farm_id = ? and number = 1").bind(farmId),
    c.env.DB.prepare("select id, item_id as itemId from aquarium_fish where farm_id = ? and tank = 1 order by added_at, id").bind(farmId),
  ]);
  return { built: tank!.results.length > 0, cost, capacity, fish: fish!.results };
}
const changed = async (c: Context<AuthEnv>, farmId: string): Promise<AquariumChangeResponse> => ({ ...(await aquariumOf(c, farmId)), items: await backpack(c, farmId) });

/** The fish a request names and how many, or null. Older pages don't say how many: 1. */
async function fishIn(c: Context<AuthEnv>): Promise<{ itemId: FishId; n: number } | null> {
  const input = (await c.req.json().catch(() => null)) as { itemId?: unknown; quantity?: unknown } | null;
  const n = input?.quantity ?? 1;
  return isFish(input?.itemId) && typeof n === "number" && Number.isInteger(n) && n >= 1 ? { itemId: input.itemId, n } : null;
}

export function aquariumRoutes(now: () => number) {
  const routes = new Hono<AuthEnv>();
  const none = (c: Context<AuthEnv>) => apiError(c, 409, "no_aquarium", "You need an aquarium. Walter Wall builds them.");

  routes.get("/", async (c) => c.json(await aquariumOf(c, c.get("farmId"))));

  // AQUA-1: one each.
  routes.post("/", async (c) => {
    const farmId = c.get("farmId");
    if (!(await c.env.DB.prepare("select 1 from characters where farm_id = ?").bind(farmId).first())) return apiError(c, 404, "not_found", "No character yet");
    const mark = randomToken();
    const [built] = await c.env.DB.batch([
      c.env.DB.prepare(`insert into aquariums (farm_id, number, id, built_at) select ?1, 1, ?2, ?3 where ${hasAll(cost)} on conflict (farm_id, number) do nothing`).bind(farmId, mark, now()),
      ...takeAll(c, farmId, mark, cost, "exists (select 1 from aquariums where farm_id = ?1 and id = ?2)"),
    ]);
    if (!built!.meta.changes) {
      if ((await aquariumOf(c, farmId)).built) return apiError(c, 409, "already_have", "You already have an aquarium.");
      return apiError(c, 409, "not_enough", (await shortOf(c, farmId, cost)) ?? "You don't have enough.");
    }
    return c.json(await changed(c, farmId), 201);
  });

  // AQUA-2 to AQUA-4: the tank takes the mark only with room in it and the fish in the Bag.
  routes.post("/fish", async (c) => {
    const input = await fishIn(c);
    if (!input) return apiError(c, 400, "bad_request", "That's not a fish");
    const { itemId, n } = input;
    const farmId = c.get("farmId");
    const mark = randomToken();
    const [marked] = await c.env.DB.batch([
      c.env.DB.prepare(
        `update aquariums set mark = ?2 where farm_id = ?1 and number = 1
           and (select count(*) from aquarium_fish where farm_id = ?1 and tank = 1) + ?5 <= ?4
           and exists (select 1 from inventory where farm_id = ?1 and item_id = ?3 and quantity >= ?5)`,
      ).bind(farmId, mark, itemId, capacity, n),
      c.env.DB.prepare(`insert into aquarium_fish (id, farm_id, tank, item_id, added_at) select ?2 || '-' || value, ?1, 1, ?3, ?4 from json_each(?5) where ${MINE}`).bind(farmId, mark, itemId, now(), JSON.stringify(Array.from({ length: Math.min(n, capacity) }, (_, i) => i))),
      ...take(c, farmId, mark, itemId, n, MINE),
    ]);
    if (marked!.meta.changes) return c.json(await changed(c, farmId));
    const tank = await aquariumOf(c, farmId);
    if (!tank.built) return none(c);
    if (tank.fish.length >= capacity) return apiError(c, 409, "already_full", "The tank is full.");
    const room = capacity - tank.fish.length;
    if (n > room) return apiError(c, 409, "already_full", `There's only room for ${room} more.`);
    return apiError(c, 409, "not_enough", n === 1 ? `You have no ${nameFor(itemId, 1)}.` : "You don't have that many.");
  });

  // AQUA-4: the one of its kind that has been in longest goes back to the Bag.
  routes.post("/removals", async (c) => {
    const itemId = (await fishIn(c))?.itemId;
    if (!itemId) return apiError(c, 400, "bad_request", "That's not a fish");
    const farmId = c.get("farmId");
    const mark = randomToken();
    const [marked] = await c.env.DB.batch([
      c.env.DB.prepare(
        `update aquariums set mark = ?2 where farm_id = ?1 and number = 1
           and exists (select 1 from aquarium_fish where farm_id = ?1 and tank = 1 and item_id = ?3)`,
      ).bind(farmId, mark, itemId),
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity) select ?1, ?3, 1 where ${MINE}
         on conflict (farm_id, item_id) do update set quantity = quantity + 1`,
      ).bind(farmId, mark, itemId),
      c.env.DB.prepare(
        `delete from aquarium_fish where ${MINE}
           and id = (select id from aquarium_fish where farm_id = ?1 and tank = 1 and item_id = ?3 order by added_at, id limit 1)`,
      ).bind(farmId, mark, itemId),
    ]);
    if (marked!.meta.changes) return c.json(await changed(c, farmId));
    if (!(await aquariumOf(c, farmId)).built) return none(c);
    return apiError(c, 404, "not_found", "That fish isn't in the tank");
  });

  return routes;
}
