import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import type { RandomInt } from "../game/character";
import { deepestOf, levelAsked, pickMonster } from "../game/delving";
import { apiError } from "../http/errors";
import { DUNGEON, monsterHealth } from "../shared/delving";
import type { Battle, DelveFightResponse, DelvingResponse } from "../shared/types";
import { openFight } from "../game/battle";
import { toStats } from "../game/stats";
import { balance } from "../shared/balance";
import { IN_BATTLE, NO_SWORD, battleCheck, fighterOf } from "./battle";
import { statColumns } from "./energy-action";
import { breakIfSpent, needTool, toolsAfter, wear } from "./tools";

// Delving, docs/design/delving.md. Mounted at /api/v1/me/delving. The fight itself is a battle (routes/battle.ts),
// which also saves the level a win opens.

async function deepestNow(c: Context<AuthEnv>, farmId: string): Promise<number> {
  const row = await c.env.DB.prepare("select cleared from delves where farm_id = ?").bind(farmId).first<{ cleared: number }>();
  return deepestOf(row?.cleared ?? 0);
}

const readCharacter = (c: Context<AuthEnv>, farmId: string) => c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();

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
    const character = await readCharacter(c, farmId);
    if (!character) return apiError(c, 404, "not_found", "No character yet");
    const fighting = await battleCheck(c, farmId);
    if (fighting) return fighting;
    const sword = await needTool(c, farmId, "sword", "no_sword", NO_SWORD);
    if (sword instanceof Response) return sword;
    const level = levelAsked(input.level, await deepestNow(c, farmId));
    if (level === "bad") return apiError(c, 400, "bad_request", "Bad request");
    if (level === "locked") return apiError(c, 409, "stage_locked", "You haven't reached that level yet.");
    // DELVE-6: the start, and enough left for one Attack.
    const start = balance.delving.startEnergy;
    const need = start + sword.energyPerGo;
    if (character.energy! < need) return apiError(c, 409, "too_tired", `Too tired to delve. You need ${need} energy.`);
    const enemy = pickMonster(battleInt);
    const max = monsterHealth(level);
    const { you, armor } = await fighterOf(c, farmId, sword);
    // COMBAT-15: the roll, and the monster's attack when it goes first.
    const open = openFight({ enemy, enemyHp: max, health: character.health!, level }, you, battleInt);
    const battle: Battle = { id: crypto.randomUUID(), enemy, placeId: DUNGEON.id, level, enemyHp: max, enemyHpMax: max, turn: 0, status: open.status };
    const hurt = armor && open.events.some((e) => e.type === "enemy_hit") ? armor : null;
    const mine = "exists (select 1 from battles where id = ?2)";
    // Two taps at once: the index of one active battle a farm lets one in, and only that one changes anything else. A fight
    // lost at once goes in as active too, then ends, so the index still guards it.
    const [made] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert or ignore into battles (id, farm_id, enemy, place_id, level, enemy_hp, enemy_hp_max, created_at, updated_at)
           select ?1, ?2, ?3, ?4, ?5, ?6, ?6, ?7, ?7 where (select energy from characters where farm_id = ?2) >= ?8 and (select health from characters where farm_id = ?2) = ?9`,
      ).bind(battle.id, farmId, enemy, battle.placeId, level, max, now(), need, character.health),
      c.env.DB.prepare(`update characters set health = ?3, energy = ${open.status === "lost" ? balance.combat.lostEnergy : `energy - ${start}`} where farm_id = ?1 and ${mine}`).bind(farmId, battle.id, open.health),
      ...(open.status === "lost" ? [c.env.DB.prepare("update battles set status = 'lost' where id = ?").bind(battle.id)] : []),
      ...(hurt ? [wear(c, farmId, hurt, 1, mine, battle.id), ...breakIfSpent(c, farmId, hurt)] : []),
    ]);
    if (!made!.meta.changes) return apiError(c, 409, "in_battle", IN_BATTLE);
    const stats = toStats(statColumns((await readCharacter(c, farmId))!), c.get("realMonth"));
    const body: DelveFightResponse = { battle, events: open.events, stats, ...(await toolsAfter(c, farmId, hurt)) };
    return c.json(body, 201);
  });

  return routes;
}
