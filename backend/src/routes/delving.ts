import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import type { RandomInt } from "../game/character";
import { deepestOf, levelAsked, pickMonster } from "../game/delving";
import { apiError } from "../http/errors";
import { DUNGEON, monsterHealth } from "../shared/delving";
import type { DelvingResponse } from "../shared/types";
import { readyToFight, startFight } from "./fights";

// Delving, docs/design/delving.md. Mounted at /api/v1/me/delving. The fight itself is a battle (routes/battle.ts),
// which also saves the level a win opens.

async function deepestNow(c: Context<AuthEnv>, farmId: string): Promise<number> {
  const row = await c.env.DB.prepare("select cleared from delves where farm_id = ?").bind(farmId).first<{ cleared: number }>();
  return deepestOf(row?.cleared ?? 0);
}

export function delvingRoutes(now: () => number, battleInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const body: DelvingResponse = { deepest: await deepestNow(c, c.get("farmId")) };
    return c.json(body);
  });

  // DELVE-3, DELVE-5: a fight at a level. It costs a little; each attack does too (COMBAT-12).
  routes.post("/fights", async (c) => {
    const input = (await c.req.json().catch(() => null)) as { level?: unknown } | null;
    if (!input || typeof input !== "object") return apiError(c, 400, "bad_request", "Bad request");
    const farmId = c.get("farmId");
    const ready = await readyToFight(c, farmId);
    if (ready instanceof Response) return ready;
    const level = levelAsked(input.level, await deepestNow(c, farmId));
    if (level === "bad") return apiError(c, 400, "bad_request", "Bad request");
    if (level === "locked") return apiError(c, 409, "stage_locked", "You haven't reached that stage yet.");
    return startFight(c, now, battleInt, ready, { enemy: () => pickMonster(battleInt), placeId: DUNGEON.id, level, health: monsterHealth(level), verb: "delve" });
  });

  return routes;
}
