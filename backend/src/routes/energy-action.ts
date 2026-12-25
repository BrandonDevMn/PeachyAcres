import type { Context } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import type { FishId } from "../shared/fish";
import type { InventoryItem } from "../shared/items";
import type { StageSkill } from "../shared/types";
import { catchStatement } from "./stages";
import { xpOf } from "../game/skills";
import { xpStatement } from "./skills";
import { type HeldTool, breakIfSpent, wearFirst, worn } from "./tools";

// Spend energy, wear the tool and add what was found, saved together: fishing, mining and foraging
// (docs/design/gathering.md). The tool's wear goes first in the D1 batch (one transaction), only with
// the energy and a use there, and leaves a mark every other statement checks: so it all happens or none
// of it does, and two actions at once never take energy or uses below 0. Returns the character's row
// after (with stage_catches on a catch, docs/design/stages.md, and first_fish on the first of a fish, FISH-10), or null if there wasn't enough.
export async function spendEnergyAndAdd(
  c: Context<AuthEnv>,
  farmId: string,
  held: HeldTool,
  items: InventoryItem[],
  /** docs/design/skills.md: the skill this try earns XP in, with the same condition. */
  skill: StageSkill,
  /** STAGE-8, STAGE-10: false on a stage already cleared or behind a boss, and for fishing (FISH-1): the find is no catch. Else the most catches there can be. */
  counts: false | { most: number | null },
  /** FISH-8: the fish caught, to count. */
  fish?: FishId,
): Promise<Record<string, number> | null> {
  const cost = held.energyPerGo;
  const mark = randomToken();
  const statements = [
    wearFirst(c, farmId, held, mark, "exists (select 1 from characters where farm_id = ?1 and energy >= ?3)", cost),
    xpStatement(c, farmId, skill, xpOf(held), worn(held, "?3"), mark),
  ];
  const catchAt = items.length > 0 && counts ? statements.length : null;
  if (counts && catchAt !== null) statements.push(catchStatement(c, farmId, skill, counts.most, worn(held, "?3"), mark)); // STAGE-2: read back below
  for (const item of items) {
    statements.push(
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity) select ?1, ?3, ?4 where ${worn(held, "?2")}
         on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
      ).bind(farmId, mark, item.itemId, item.quantity),
    );
  }
  const hadAt = fish ? statements.length : null;
  if (fish) {
    statements.push(
      // FISH-10: whether they've had one before, read just before it's written.
      c.env.DB.prepare("select 1 as had from fish_catches where farm_id = ? and item_id = ?").bind(farmId, fish),
      c.env.DB.prepare(
        `insert into fish_catches (farm_id, item_id, caught) select ?1, ?3, 1 where ${worn(held, "?2")}
         on conflict (farm_id, item_id) do update set caught = caught + 1`,
      ).bind(farmId, mark, fish),
    );
  }
  const energyAt = statements.length;
  statements.push(
    c.env.DB.prepare(`update characters set energy = energy - ?3 where farm_id = ?1 and ${worn(held, "?2")} returning *`).bind(farmId, mark, cost),
    ...breakIfSpent(c, farmId, held),
  );
  const results = await c.env.DB.batch<Record<string, number>>(statements);
  const row = results[energyAt]!.results[0];
  if (!row) return null;
  const caught = catchAt === null ? undefined : results[catchAt]!.results[0]; // none when another go just made the last one
  const first = hadAt !== null && results[hadAt]!.results.length === 0;
  return { ...row, ...(caught && { stage_catches: caught.catches! }), ...(first && { first_fish: 1 }) };
}

/** The stats columns of a returned row, for toStats(). */
export function statColumns(row: Record<string, number>) {
  return { energy: row.energy!, energyMax: row.energy_max!, health: row.health!, healthMax: row.health_max! };
}
