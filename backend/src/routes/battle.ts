import { balance } from "../shared/balance";
import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import type { RandomInt } from "../game/character";
import { ENEMY_HP, ENEMIES, resolveTurn, rollEncounter, startsBattle, type Activity, enemyAt } from "../game/battle";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import type { Battle, BattleEvent, BattleResponse, BattleTurnResponse, EnemyId, BattleStatus } from "../shared/types";
import { foodInfo, noUse } from "../shared/food";
import { gainOf } from "../game/food";
import type { InventoryItem, ItemId } from "../shared/items";
import { take } from "./barns";
import { statColumns } from "./energy-action";
import { progressAfter, totalXp, xpStatement } from "./skills";
import { levelOf } from "../game/skills";
import { itemName } from "../shared/items";
import { pickOne } from "../shared/tools";
import { type HeldTool, breakIfSpent, hasUses, toolInUse, toolsAfter, wear } from "./tools";

// Battles, docs/design/combat.md. The turn route is mounted at /api/v1/me/battle; the gathers
// (fishing, mining, foraging) call battleCheck() and maybeStartBattle() below.

interface BattleRow {
  id: string;
  farm_id: string;
  enemy: EnemyId;
  place_id: string;
  enemy_hp: number;
  enemy_hp_max: number;
  turn: number;
  status: BattleStatus;
  last_request_id: string | null;
  last_answer: string | null;
}

export const IN_BATTLE = "You're in a battle! Finish it first.";
export const NO_SWORD = "You need a sword. Marnie Trinkett gives your first one free.";

const toBattle = (row: BattleRow): Battle => ({
  id: row.id,
  enemy: row.enemy,
  placeId: row.place_id,
  enemyHp: row.enemy_hp,
  enemyHpMax: row.enemy_hp_max,
  turn: row.turn,
  status: row.status,
});

function activeBattle(c: Context<AuthEnv>, farmId: string) {
  return c.env.DB.prepare("select * from battles where farm_id = ? and status = 'active'").bind(farmId).first<BattleRow>();
}

/** docs/design/admin.md: a farm's battle in progress, for the admin panel (read-only). */
export async function battleView(c: Context<AuthEnv>, farmId: string): Promise<Battle | null> {
  const row = await activeBattle(c, farmId);
  return row ? toBattle(row) : null;
}

/** Rule 2: a gather or sleep during a battle is refused; returns the refusal, or null. */
export async function battleCheck(c: Context<AuthEnv>, farmId: string) {
  return (await activeBattle(c, farmId)) ? apiError(c, 409, "in_battle", IN_BATTLE) : null;
}

/**
 * Rolls the d20 of a gather that found nothing (COMBAT-1). If a battle starts, the energy is spent once
 * and the battle saved, together, in one batch with the same "has the energy" condition. The
 * unique index on active battles stops a second one; that batch then fails as a whole.
 * Returns null (no battle: an ordinary miss), the started battle and stats, or a refusal.
 */
export async function maybeStartBattle(
  c: Context<AuthEnv>,
  farmId: string,
  activity: Activity,
  placeId: string,
  held: HeldTool,
  battleInt: RandomInt,
  now: () => number,
): Promise<null | { battle: Battle; stats: ReturnType<typeof toStats> } | Response> {
  if (!startsBattle(rollEncounter(battleInt), c.get("realMonth"))) return null;
  const id = crypto.randomUUID();
  const cost = held.energyPerGo;
  const at = now();
  let results;
  try {
    results = await c.env.DB.batch<Record<string, number>>([
      c.env.DB.prepare(
        `insert into battles (id, farm_id, enemy, place_id, enemy_hp, enemy_hp_max, turn, status, created_at, updated_at)
           select ?, farm_id, ?, ?, ?, ?, 0, 'active', ?, ? from characters where farm_id = ? and energy >= ? and ${hasUses(held)}`,
      ).bind(id, enemyAt(activity), placeId, ENEMY_HP, ENEMY_HP, at, at, farmId, cost),
      // docs/design/skills.md: the try still earns its gather XP (only if the battle was saved).
      xpStatement(c, farmId, activity, "exists (select 1 from battles where id = ?3)", id),
      wear(c, farmId, held, 1, "exists (select 1 from battles where id = ?2)", id), // SKILL-11
      c.env.DB.prepare(
        "update characters set energy = energy - ? where farm_id = ? and energy >= ? and exists (select 1 from battles where id = ?) returning *",
      ).bind(cost, farmId, cost, id),
      ...breakIfSpent(c, farmId, held),
    ]);
  } catch {
    return apiError(c, 409, "in_battle", IN_BATTLE); // another battle started first
  }
  const row = results[3]!.results[0];
  if (!row) return null; // no energy after all: the caller refuses as usual
  return {
    battle: { id, enemy: enemyAt(activity), placeId, enemyHp: ENEMY_HP, enemyHpMax: ENEMY_HP, turn: 0, status: "active" },
    stats: toStats(statColumns(row), c.get("realMonth")),
  };
}

const ACTIONS = ["attack", "item", "run"] as const;

export function battleRoutes(now: () => number, battleInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const row = await activeBattle(c, c.get("farmId"));
    const body: BattleResponse = { battle: row ? toBattle(row) : null };
    return c.json(body);
  });

  routes.post("/turns", async (c) => {
    let input: { battleId?: unknown; turn?: unknown; requestId?: unknown; action?: unknown; itemId?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const { battleId, turn, requestId, action } = input;
    if (
      typeof battleId !== "string" ||
      typeof requestId !== "string" ||
      requestId.length < 1 ||
      requestId.length > 64 ||
      !Number.isInteger(turn) ||
      (turn as number) < 0 ||
      !ACTIONS.includes(action as (typeof ACTIONS)[number])
    ) {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const farmId = c.get("farmId");
    const row = await c.env.DB.prepare("select * from battles where id = ? and farm_id = ?").bind(battleId, farmId).first<BattleRow>();
    if (!row) return apiError(c, 404, "not_found", "No such battle");

    // Rule 3: the same request again gets its first answer (with the stats as they are now).
    if (row.last_request_id === requestId && row.last_answer) {
      return c.json({ ...(JSON.parse(row.last_answer) as object), ...(await statsAndItems(c, farmId, row.status === "won" || row.last_answer.includes('"ate"'))), ...(await toolsAfter(c, farmId)) });
    }
    if (row.status !== "active") {
      return c.json({ error: { code: "not_in_battle", message: "This battle is over." }, battle: toBattle(row) }, 409);
    }
    if (turn !== row.turn) {
      return c.json({ error: { code: "stale_turn", message: "The battle moved on." }, battle: toBattle(row) }, 409);
    }
    const eating = action === "item";
    const food = eating ? foodInfo(input.itemId) : null;
    if (eating && !food) return apiError(c, 409, "no_usable_item", "You can't use that in a battle.");
    // COMBAT-5: no sword, no attack (nothing rolled, no turn used).
    const held = await toolInUse(c, farmId, "sword");
    if (action === "attack" && !held) return apiError(c, 409, "no_sword", NO_SWORD);
    if (action === "attack" && held === "none_picked") return apiError(c, 409, "no_tool_picked", pickOne("sword"));
    // COMBAT-6: Run works without a Sword, with no bonus and nothing to wear.
    const sword = eating || held === "none_picked" ? null : held;

    const character = await c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
    if (!character) return apiError(c, 404, "not_found", "No character yet");
    const stats = toStats(statColumns(character), c.get("realMonth"));
    const itemId = input.itemId as ItemId;
    if (food) {
      const has = await c.env.DB.prepare("select 1 from inventory where farm_id = ? and item_id = ?").bind(farmId, itemId).first();
      if (!has) return apiError(c, 409, "no_usable_item", `You have no ${itemName(itemId)}.`);
      const useless = noUse(food, stats);
      if (useless) return apiError(c, 409, "not_hungry", useless); // COOK-5: no turn used
    }
    const gain = food && gainOf(food, stats);
    const before = await totalXp(c, farmId, "combat"); // docs/design/skills.md
    const result = resolveTurn({ enemy: row.enemy, enemyHp: row.enemy_hp, health: food ? stats.health.current : character.health! }, gain ? { ate: itemId, gain } : (action as "attack" | "run"), battleInt, levelOf(before), sword);
    const battle: Battle = { ...toBattle(row), enemyHp: result.enemyHp, turn: row.turn + 1, status: result.status };
    const answer = { battle, events: result.events };
    const drop = result.events.find((e): e is Extract<BattleEvent, { type: "won" }> => e.type === "won")?.drop;

    // Rule 3: the whole turn in one batch. The first statement only moves the battle on from the
    // turn this request saw; the others only act if it did (the battle carries this request's id).
    const mine = "exists (select 1 from battles where id = ? and last_request_id = ?)";
    const statements = [
      c.env.DB.prepare(
        `update battles set enemy_hp = ?, turn = turn + 1, status = ?, last_request_id = ?, last_answer = ?, updated_at = ?
           where id = ? and turn = ? and status = 'active'${sword ? ` and ${hasUses(sword)}` : ""}${food ? ` and exists (select 1 from inventory where farm_id = battles.farm_id and item_id = '${itemId}')` : ""} returning id`,
      ).bind(result.enemyHp, result.status, requestId, JSON.stringify(answer), now(), row.id, row.turn),
      c.env.DB.prepare(
        `update characters set health = ?, energy = case when ? then ${balance.combat.lostEnergy} else max(0, energy + ?) end where farm_id = ? and ${mine}`,
      ).bind(result.health, result.status === "lost" ? 1 : 0, action === "run" ? -balance.combat.runEnergy : (gain?.energy ?? 0), farmId, row.id, requestId),
      // docs/design/skills.md: 1 Combat XP for each Attack and Run, only for the turn this request made.
      ...(food ? take(c, farmId, requestId, itemId, 1, "exists (select 1 from battles where farm_id = ?1 and last_request_id = ?2)") : [xpStatement(c, farmId, "combat", "exists (select 1 from battles where id = ?3 and last_request_id = ?4)", row.id, requestId)]),
    ];
    if (drop) {
      statements.push(
        c.env.DB.prepare(
          `insert into inventory (farm_id, item_id, quantity) select ?, ?, 1 where ${mine}
           on conflict (farm_id, item_id) do update set quantity = quantity + 1`,
        ).bind(farmId, drop, row.id, requestId),
      );
    }
    if (sword) statements.push(wear(c, farmId, sword, 1, "exists (select 1 from battles where id = ?2 and last_request_id = ?3)", row.id, requestId), ...breakIfSpent(c, farmId, sword));
    const results = await c.env.DB.batch(statements);
    if (results[0]!.results.length === 0) {
      const now2 = await c.env.DB.prepare("select * from battles where id = ?").bind(row.id).first<BattleRow>();
      return c.json({ error: { code: "stale_turn", message: "The battle moved on." }, battle: toBattle(now2!) }, 409);
    }
    const body: BattleTurnResponse = { ...answer, ...(await statsAndItems(c, farmId, !!drop || !!food)), ...(await progressAfter(c, farmId, "combat", before)), ...(await toolsAfter(c, farmId, sword)) };
    return c.json(body);
  });

  return routes;
}

/** The character's stats now, and after a win or a meal the backpack. */
async function statsAndItems(c: Context<AuthEnv>, farmId: string, withItems: boolean) {
  const row = await c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
  const stats = toStats(statColumns(row!), c.get("realMonth"));
  if (!withItems) return { stats };
  const items = await c.env.DB.prepare("select item_id as itemId, quantity from inventory where farm_id = ?").bind(farmId).all<InventoryItem>();
  return { stats, items: items.results };
}

export { ENEMIES };
