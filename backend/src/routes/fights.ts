import type { Context } from "hono";
import type { AuthEnv } from "../auth/session";
import { openFight } from "../game/battle";
import type { RandomInt } from "../game/character";
import { xpOf } from "../game/skills";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import type { Battle, DelveFightResponse, EnemyId } from "../shared/types";
import { IN_BATTLE, NO_SWORD, battleCheck, fighterOf } from "./battle";
import { statColumns } from "./energy-action";
import { progressAfter, totalXp, xpStatement } from "./skills";
import { type HeldTool, breakIfSpent, needTool, toolsAfter, wear } from "./tools";

// Starting a fight, the same for the dungeon (docs/design/delving.md) and the mine's bosses (docs/design/mine-bosses.md).
// The turns are routes/battle.ts.

const readCharacter = (c: Context<AuthEnv>, farmId: string) => c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();

export interface Ready {
  character: Record<string, number>;
  sword: HeldTool;
}

/** What any fight needs first: a character, no battle going on and a Sword in use. A Response is the refusal. */
export async function readyToFight(c: Context<AuthEnv>, farmId: string): Promise<Ready | Response> {
  const character = await readCharacter(c, farmId);
  if (!character) return apiError(c, 404, "not_found", "No character yet");
  const fighting = await battleCheck(c, farmId);
  if (fighting) return fighting;
  const sword = await needTool(c, farmId, "sword", "no_sword", NO_SWORD);
  return sword instanceof Response ? sword : { character, sword };
}

/** The energy, who goes first, and the battle itself, saved together. `level` is null for a boss, which has none. */
export async function startFight(
  c: Context<AuthEnv>,
  now: () => number,
  battleInt: RandomInt,
  { character, sword }: Ready,
  { enemy: pick, placeId, level, health, verb }: { enemy: () => EnemyId; placeId: string; level: number | null; health: number; verb: string },
) {
  const farmId = c.get("farmId");
  // DELVE-6, BOSS-4: the start, and enough left for one Attack.
  const start = balance.delving.startEnergy;
  const need = start + sword.energyPerGo;
  if (character.energy! < need) return apiError(c, 409, "too_tired", `Too tired to ${verb}. You need ${need} energy.`);
  const enemy = pick();
  const max = health;
  const { you, armor } = await fighterOf(c, farmId, sword);
  // COMBAT-15: the roll, and the monster's attack when it goes first.
  const open = openFight({ enemy, enemyHp: max, health: character.health!, level: level ?? 1 }, you, battleInt);
  const battle: Battle = { id: crypto.randomUUID(), enemy, placeId, ...(level === null ? {} : { level }), enemyHp: max, enemyHpMax: max, turn: 0, status: open.status };
  const hurt = armor && open.events.some((e) => e.type === "enemy_hit") ? armor : null;
  const before = hurt && (await totalXp(c, farmId, "combat"));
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
    ...(hurt ? [wear(c, farmId, hurt, 1, mine, battle.id), ...breakIfSpent(c, farmId, hurt), xpStatement(c, farmId, "combat", xpOf(hurt), "exists (select 1 from battles where id = ?3)", battle.id)] : []), // SKILL-2
  ]);
  if (!made!.meta.changes) return apiError(c, 409, "in_battle", IN_BATTLE);
  const stats = toStats(statColumns((await readCharacter(c, farmId))!), c.get("realMonth"));
  const body: DelveFightResponse = { battle, events: open.events, stats, ...(before === null ? {} : await progressAfter(c, farmId, "combat", before)), ...(await toolsAfter(c, farmId, hurt)) };
  return c.json(body, 201);
}
