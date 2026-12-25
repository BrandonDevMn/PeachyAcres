import type { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import { itemName } from "../shared/items";
import { runeFits, runeOf } from "../shared/magic";
import { type OwnedTool, toolInfo } from "../shared/tools";
import type { EnchantResponse } from "../shared/types";
import { backpack } from "./barns";
import { statColumns } from "./energy-action";
import { toolsAfter, toolsNow } from "./tools";
import { MAGIC_TABLE, craftingRoutes, hasAll, isBuilt, shortOf, takeAll } from "./workbench";

// The magic table, docs/design/magic.md, at /api/v1/me/magic-table: scrolls are made as at the workbench, and a rune goes on a tool here.
// An enchantment is on the tool's own row in `tools`; a new tool gets its row with it.

const ENERGY = balance.magic.energy;

export function magicRoutes(now: () => number): Hono<AuthEnv> {
  const routes = craftingRoutes(MAGIC_TABLE, now);

  // MAGIC-3 to MAGIC-5: the table takes this request's mark only with the rune, the energy and the very tool there.
  routes.post("/enchantments", async (c) => {
    const input = (await c.req.json().catch(() => null)) as { rune?: unknown; itemId?: unknown; toolId?: unknown } | null;
    const rune = runeOf(input?.rune);
    const tool = typeof input?.itemId === "string" ? toolInfo(input.itemId) : null;
    const toolId = input?.toolId ?? null;
    if (!rune || !tool || (toolId !== null && typeof toolId !== "string")) return apiError(c, 400, "bad_request", "No such rune or tool");
    if (!runeFits(rune, tool.itemId)) return apiError(c, 400, "bad_request", "That rune doesn't go on that tool.");
    const farmId = c.get("farmId");
    if (!(await isBuilt(c, farmId, MAGIC_TABLE))) return apiError(c, 409, MAGIC_TABLE.noneCode, MAGIC_TABLE.none);
    const same = (t: OwnedTool) => t.itemId === tool.itemId && t.id === toolId;
    const mine = (await toolsNow(c, farmId)).filter(same);
    if (!mine[0]) return apiError(c, 404, "not_found", "You don't have that tool.");
    if (mine[0].rune) return apiError(c, 409, "already_have", `That ${itemName(tool.itemId)} is already enchanted.`);
    const mark = randomToken();
    const id = toolId ?? crypto.randomUUID();
    const done = "exists (select 1 from magic_tables where farm_id = ?1 and craft_mark = ?2)";
    const there =
      toolId === null
        ? "coalesce((select quantity from inventory where farm_id = ?1 and item_id = ?4), 0) > (select count(*) from tools where farm_id = ?1 and item_id = ?4) and ?5 is not null"
        : "exists (select 1 from tools where id = ?5 and farm_id = ?1 and item_id = ?4 and rune is null)";
    const [, spent] = await c.env.DB.batch<Record<string, number>>([
      c.env.DB.prepare(
        `update magic_tables set craft_mark = ?2 where farm_id = ?1 and ${hasAll({ [rune]: 1 })} and ${there}
           and exists (select 1 from characters where farm_id = ?1 and energy >= ?3)`,
      ).bind(farmId, mark, ENERGY, tool.itemId, id),
      c.env.DB.prepare(`update characters set energy = energy - ?3 where farm_id = ?1 and ${done} returning *`).bind(farmId, mark, ENERGY),
      ...takeAll(c, farmId, mark, { [rune]: 1 }, done),
      ...(toolId === null
        ? [
            c.env.DB.prepare(`insert into tools (id, farm_id, item_id, uses_left, rune) select ?3, ?1, ?4, ?5, ?6 where ${done}`).bind(farmId, mark, id, tool.itemId, tool.durability, rune),
            // SKILL-13: new ones are all alike, so when a new one was in use, it's this one now.
            c.env.DB.prepare(`update tool_picks set tool_id = ?3 where farm_id = ?1 and item_id = ?4 and tool_id is null and ${done}`).bind(farmId, mark, id, tool.itemId),
          ]
        : [c.env.DB.prepare(`update tools set rune = ?4 where id = ?3 and farm_id = ?1 and ${done}`).bind(farmId, mark, id, rune)]),
    ]);
    const row = spent!.results[0];
    if (!row) {
      const short = await shortOf(c, farmId, { [rune]: 1 });
      if (short) return apiError(c, 409, "not_enough", short);
      const { energy } = (await c.env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>())!;
      return energy < ENERGY ? apiError(c, 409, "too_tired", `You need ${ENERGY} energy to enchant.`) : apiError(c, 409, "nothing_to_do", "Something just changed. Try again.");
    }
    const body: EnchantResponse = { itemId: tool.itemId, rune, stats: toStats(statColumns(row), c.get("realMonth")), items: await backpack(c, farmId), ...(await toolsAfter(c, farmId)) };
    return c.json(body);
  });

  return routes;
}
