import { balance } from "../shared/balance";
import { bossOf } from "../shared/bosses";
import { stageView } from "../game/stages";
import { stageNumber } from "../shared/stages";
import { stageNow } from "./stages";
import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import type { RandomInt } from "../game/character";
import { ENEMIES, type Fighter, resolveTurn } from "../game/battle";
import { xpOf } from "../game/skills";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import type { Battle, BattleEvent, BattleResponse, BattleTurnResponse, EnemyId, BattleStatus } from "../shared/types";
import { spellInfo } from "../shared/magic";
import { foodInfo, noUse } from "../shared/food";
import { gainOf } from "../game/food";
import type { InventoryItem, ItemId } from "../shared/items";
import { take } from "./barns";
import { statColumns } from "./energy-action";
import { levelNow, progressAfter, totalXp, xpStatement } from "./skills";
import { itemName } from "../shared/items";
import { pickOne } from "../shared/tools";
import { type HeldTool, breakIfSpent, hasUses, toolInUse, toolsAfter, wear } from "./tools";

// Battles, docs/design/combat.md. The turn route is mounted at /api/v1/me/battle; the gathers
// (fishing, mining, foraging) call battleCheck() below. Delving and the mine's bosses start them (routes/fights.ts, COMBAT-1).

interface BattleRow {
  id: string;
  farm_id: string;
  enemy: EnemyId;
  place_id: string;
  level: number | null;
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
  ...(row.level === null ? {} : { level: row.level }),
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

/** COMBAT-13, COMBAT-16: the player as they fight now, and the armor to wear down when hit. */
export async function fighterOf(c: Context<AuthEnv>, farmId: string, sword: HeldTool | null): Promise<{ you: Fighter; armor: HeldTool | null }> {
  const [skill, worn] = [await levelNow(c, farmId, "combat"), await toolInUse(c, farmId, "armor")];
  const armor = worn === "none_picked" ? null : worn;
  return { you: { skill, sword, armor: armor?.armor ?? 0, guard: armor?.element ? { element: armor.element, block: armor.elementBlock } : null }, armor };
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
      return c.json({ ...(JSON.parse(row.last_answer) as object), ...(await statsAndItems(c, farmId, row.status === "won" || /"(ate|spell)"/.test(row.last_answer))), ...(await toolsAfter(c, farmId)) });
    }
    if (row.status !== "active") {
      return c.json({ error: { code: "not_in_battle", message: "This battle is over." }, battle: toBattle(row) }, 409);
    }
    if (turn !== row.turn) {
      return c.json({ error: { code: "stale_turn", message: "The battle moved on." }, battle: toBattle(row) }, 409);
    }
    const using = action === "item";
    const food = using ? foodInfo(input.itemId) : null;
    const spell = using ? spellInfo(input.itemId) : null; // COMBAT-19
    if (using && !food && !spell) return apiError(c, 409, "no_usable_item", "You can't use that in a battle.");
    // COMBAT-5: no sword, no attack (nothing rolled, no turn used).
    const held = await toolInUse(c, farmId, "sword");
    if (action === "attack" && !held) return apiError(c, 409, "no_sword", NO_SWORD);
    if (action === "attack" && held === "none_picked") return apiError(c, 409, "no_tool_picked", pickOne("sword"));
    // COMBAT-6, COMBAT-7: only an Attack uses the Sword.
    const sword = action === "attack" ? (held as HeldTool) : null;

    const character = await c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
    if (!character) return apiError(c, 404, "not_found", "No character yet");
    const stats = toStats(statColumns(character), c.get("realMonth"));
    const itemId = input.itemId as ItemId;
    // COMBAT-12: no turn used.
    const cost = spell?.energy ?? sword?.energyPerGo ?? 0;
    if (stats.energy.current < cost) return apiError(c, 409, "too_tired_to_attack", `Too tired to ${spell ? `cast ${spell.name}` : "attack"}. You need ${cost} energy.`);
    if (using) {
      const has = await c.env.DB.prepare("select 1 from inventory where farm_id = ? and item_id = ?").bind(farmId, itemId).first();
      if (!has) return apiError(c, 409, "no_usable_item", `You have no ${itemName(itemId)}.`);
      const useless = food && noUse(food, stats);
      if (useless) return apiError(c, 409, "not_hungry", useless); // COOK-5: no turn used
    }
    const gain = food && gainOf(food, stats);
    const before = await totalXp(c, farmId, "combat"); // docs/design/skills.md
    const { you, armor } = await fighterOf(c, farmId, sword);
    const result = resolveTurn({ enemy: row.enemy, enemyHp: row.enemy_hp, health: food ? stats.health.current : character.health!, level: row.level ?? 1 }, gain ? { ate: itemId, gain } : spell ? { cast: spell } : (action as "attack" | "run"), battleInt, you);
    const hurt = armor && result.events.some((e) => e.type === "enemy_hit") ? armor : null; // COMBAT-16
    const xp = (sword || spell ? xpOf(sword) : 0) + (hurt ? xpOf(hurt) : 0);
    const battle: Battle = { ...toBattle(row), enemyHp: result.enemyHp, turn: row.turn + 1, status: result.status };
    // DELVE-2: a win at the deepest level opens the next. Reached levels only grow, so the read can't be ahead of the write.
    const won = result.status === "won" && row.level !== null;
    const cleared = won ? ((await c.env.DB.prepare("select cleared from delves where farm_id = ?").bind(farmId).first<{ cleared: number }>())?.cleared ?? 0) : 0;
    // BOSS-3: a win over the boss in the way opens the mine's next stage; one fought again opens nothing.
    const boss = result.status === "won" ? bossOf(row.enemy) : null;
    const bossStage = boss && balance.bosses[boss.id].stage;
    const mineAt = bossStage === null ? null : await stageNow(c, farmId, "mining");
    const mineView = mineAt && stageView("mining", mineAt.catches, mineAt.cleared);
    const inTheWay = mineView?.bossWaiting === true && stageNumber(mineView) === bossStage;
    /** STAGE-10: a boss's stage has no finds, so its win stands for all of them. */
    const past = (bossStage ?? 0) * balance.stages.catchesPerStage;
    const answer = {
      battle,
      events: result.events,
      ...(won && row.level! > cleared ? { opened: row.level! + 1 } : {}),
      // movedUp is for a catch, whose toast says so; here the end card does (BATTLEUI-5).
      ...(inTheWay ? { opened: bossStage! + 1, stage: { ...stageView("mining", past, bossStage!), movedUp: false } } : {}),
    };
    const drop = result.events.find((e): e is Extract<BattleEvent, { type: "won" }> => e.type === "won")?.drop;

    // Rule 3: the whole turn in one batch. The first statement only moves the battle on from the
    // turn this request saw; the others only act if it did (the battle carries this request's id).
    const mine = "exists (select 1 from battles where id = ? and last_request_id = ?)";
    const statements = [
      c.env.DB.prepare(
        `update battles set enemy_hp = ?, turn = turn + 1, status = ?, last_request_id = ?, last_answer = ?, updated_at = ?
           where id = ? and turn = ? and status = 'active'${sword ? ` and ${hasUses(sword)}` : ""}${cost ? ` and exists (select 1 from characters where farm_id = battles.farm_id and energy >= ${cost})` : ""}${using ? ` and exists (select 1 from inventory where farm_id = battles.farm_id and item_id = '${itemId}')` : ""} returning id`,
      ).bind(result.enemyHp, result.status, requestId, JSON.stringify(answer), now(), row.id, row.turn),
      c.env.DB.prepare(
        `update characters set health = ?, energy = case when ? then ${balance.combat.lostEnergy} else max(0, energy + ?) end where farm_id = ? and ${mine}`,
      ).bind(result.health, result.status === "lost" ? 1 : 0, (gain?.energy ?? 0) - cost, farmId, row.id, requestId),
      ...(using ? take(c, farmId, requestId, itemId, 1, "exists (select 1 from battles where farm_id = ?1 and last_request_id = ?2)") : []),
      // SKILL-2: Combat XP for the Attack or spell, and for a hit taken in armor, only for the turn this request made.
      ...(xp ? [xpStatement(c, farmId, "combat", xp, "exists (select 1 from battles where id = ?3 and last_request_id = ?4)", row.id, requestId)] : []),
    ];
    if (drop) {
      statements.push(
        c.env.DB.prepare(
          `insert into inventory (farm_id, item_id, quantity) select ?, ?, 1 where ${mine}
           on conflict (farm_id, item_id) do update set quantity = quantity + 1`,
        ).bind(farmId, drop, row.id, requestId),
      );
    }
    if (won) {
      statements.push(
        c.env.DB.prepare(`insert into delves (farm_id, cleared) select ?, ? where ${mine} on conflict (farm_id) do update set cleared = max(cleared, excluded.cleared)`).bind(farmId, row.level, row.id, requestId),
      );
    }
    if (bossStage !== null) {
      statements.push(
        c.env.DB.prepare(`insert into mine_bosses (farm_id, cleared) select ?, ? where ${mine} on conflict (farm_id) do update set cleared = max(cleared, excluded.cleared)`).bind(farmId, bossStage, row.id, requestId),
      );
      if (inTheWay) statements.push(c.env.DB.prepare(`update stages set catches = max(catches, ?) where farm_id = ? and skill = 'mining' and ${mine}`).bind(past, farmId, row.id, requestId));
    }
    const thisTurn = "exists (select 1 from battles where id = ?2 and last_request_id = ?3)";
    if (hurt) statements.push(wear(c, farmId, hurt, 1, thisTurn, row.id, requestId), ...breakIfSpent(c, farmId, hurt));
    if (sword) statements.push(wear(c, farmId, sword, 1, thisTurn, row.id, requestId), ...breakIfSpent(c, farmId, sword));
    const results = await c.env.DB.batch(statements);
    if (results[0]!.results.length === 0) {
      const now2 = await c.env.DB.prepare("select * from battles where id = ?").bind(row.id).first<BattleRow>();
      return c.json({ error: { code: "stale_turn", message: "The battle moved on." }, battle: toBattle(now2!) }, 409);
    }
    const body: BattleTurnResponse = { ...answer, ...(await statsAndItems(c, farmId, !!drop || using)), ...(await progressAfter(c, farmId, "combat", before)), ...(await toolsAfter(c, farmId, sword, hurt)) };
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
