import type { Context } from "hono";
import type { AuthEnv } from "../auth/session";
import type { InventoryItem } from "../shared/items";
import { type Tool, type ToolKind, bestTool, toolsOf } from "../shared/tools";
import type { StageSkill } from "../shared/types";
import { catchStatement } from "./stages";
import { xpStatement } from "./skills";

// Spend energy and maybe add an item, saved together: fishing (docs/design/gathering.md) and mining (docs/design/gathering.md).
// Both statements carry the same "energy >= cost" condition and run in one D1 batch
// (one transaction), so either both happen or neither does, and two actions at once can never
// take energy below 0. Returns the character's row after (with stage_catches on a find, docs/design/stages.md), or
// null if there wasn't enough energy.
export async function spendEnergyAndAdd(
  c: Context<AuthEnv>,
  farmId: string,
  cost: number,
  item: InventoryItem | null,
  /** docs/design/skills.md: the skill this try earns 1 XP in, with the same energy condition. */
  skill: StageSkill,
): Promise<Record<string, number> | null> {
  const statements = [];
  statements.push(xpStatement(c, farmId, skill, "exists (select 1 from characters where farm_id = ?1 and energy >= ?3)", cost));
  if (item) {
    statements.push(catchStatement(c, farmId, skill, cost)); // STAGE-2, second: read back below
    statements.push(
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity)
           select farm_id, ?, ? from characters where farm_id = ? and energy >= ?
         on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
      ).bind(item.itemId, item.quantity, farmId, cost),
    );
  }
  statements.push(
    c.env.DB.prepare("update characters set energy = energy - ? where farm_id = ? and energy >= ? returning *").bind(cost, farmId, cost),
  );
  const results = await c.env.DB.batch<Record<string, number>>(statements);
  const row = results.at(-1)!.results[0];
  if (!row) return null;
  return item ? { ...row, stage_catches: results[1]!.results[0]!.catches! } : row;
}

/** GATHER-8: the best tool of a kind in the farm's backpack, or null with none. */
export async function bestToolIn(c: Context<AuthEnv>, farmId: string, kind: ToolKind): Promise<Tool | null> {
  const ids = toolsOf(kind).map((t) => t.itemId);
  const rows = await c.env.DB.prepare(`select item_id from inventory where farm_id = ? and quantity >= 1 and item_id in (${ids.map(() => "?").join(", ")})`)
    .bind(farmId, ...ids)
    .all<{ item_id: string }>();
  return bestTool(kind, rows.results.map((r) => r.item_id));
}

/** The stats columns of a returned row, for toStats(). */
export function statColumns(row: Record<string, number>) {
  return { energy: row.energy!, energyMax: row.energy_max!, health: row.health!, healthMax: row.health_max! };
}
