import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import type { BonfireBuildResponse, BonfireResponse } from "../shared/types";
import { backpack } from "./barns";
import { hasAll, shortOf, takeAll } from "./workbench";

// The bonfire, docs/design/bonfire.md, at /api/v1/me/bonfire. Building is one D1 batch, as in aquarium.ts.

const { cost } = balance.bonfire;

async function view(c: Context<AuthEnv>, farmId: string): Promise<BonfireResponse> {
  return { built: (await c.env.DB.prepare("select 1 from bonfires where farm_id = ?").bind(farmId).first()) !== null, cost };
}

export function bonfireRoutes(now: () => number) {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => c.json(await view(c, c.get("farmId"))));

  // FIRE-1: one each.
  routes.post("/", async (c) => {
    const farmId = c.get("farmId");
    if (!(await c.env.DB.prepare("select 1 from characters where farm_id = ?").bind(farmId).first())) return apiError(c, 404, "not_found", "No character yet");
    const mark = randomToken();
    const [built] = await c.env.DB.batch([
      c.env.DB.prepare(`insert into bonfires (farm_id, id, built_at) select ?1, ?2, ?3 where ${hasAll(cost)} on conflict (farm_id) do nothing`).bind(farmId, mark, now()),
      ...takeAll(c, farmId, mark, cost, "exists (select 1 from bonfires where farm_id = ?1 and id = ?2)"),
    ]);
    if (!built!.meta.changes) {
      if ((await view(c, farmId)).built) return apiError(c, 409, "already_have", "You already have a bonfire.");
      return apiError(c, 409, "not_enough", (await shortOf(c, farmId, cost)) ?? "You don't have enough.");
    }
    return c.json({ ...(await view(c, farmId)), items: await backpack(c, farmId) } satisfies BonfireBuildResponse, 201);
  });

  return routes;
}
