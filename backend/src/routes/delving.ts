import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import type { RandomInt } from "../game/character";
import { deepestOf, levelAsked, pickMonster } from "../game/delving";
import { apiError } from "../http/errors";
import { DUNGEON, monsterHealth } from "../shared/delving";
import type { Battle, DelveFightResponse, DelvingResponse } from "../shared/types";
import { IN_BATTLE, NO_SWORD, battleCheck } from "./battle";
import { needTool } from "./tools";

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

  // DELVE-3, DELVE-5: a fight at a level. It costs nothing; the attacks do (COMBAT-12).
  routes.post("/fights", async (c) => {
    const input = (await c.req.json().catch(() => null)) as { level?: unknown } | null;
    if (!input || typeof input !== "object") return apiError(c, 400, "bad_request", "Bad request");
    const farmId = c.get("farmId");
    const character = await c.env.DB.prepare("select 1 from characters where farm_id = ?").bind(farmId).first();
    if (!character) return apiError(c, 404, "not_found", "No character yet");
    const fighting = await battleCheck(c, farmId);
    if (fighting) return fighting;
    const sword = await needTool(c, farmId, "sword", "no_sword", NO_SWORD);
    if (sword instanceof Response) return sword;
    const level = levelAsked(input.level, await deepestNow(c, farmId));
    if (level === "bad") return apiError(c, 400, "bad_request", "Bad request");
    if (level === "locked") return apiError(c, 409, "stage_locked", "You haven't reached that level yet.");
    const health = monsterHealth(level);
    const battle: Battle = { id: crypto.randomUUID(), enemy: pickMonster(battleInt), placeId: DUNGEON.id, level, enemyHp: health, enemyHpMax: health, turn: 0, status: "active" };
    // Two taps at once: the index of one active battle a farm lets one in.
    const { meta } = await c.env.DB.prepare(
      "insert or ignore into battles (id, farm_id, enemy, place_id, level, enemy_hp, enemy_hp_max, created_at, updated_at) values (?1, ?2, ?3, ?4, ?5, ?6, ?6, ?7, ?7)",
    )
      .bind(battle.id, farmId, battle.enemy, battle.placeId, level, health, now())
      .run();
    if (!meta.changes) return apiError(c, 409, "in_battle", IN_BATTLE);
    const body: DelveFightResponse = { battle };
    return c.json(body, 201);
  });

  return routes;
}
