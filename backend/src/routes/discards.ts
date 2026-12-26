import type { Context } from "hono";
import type { AuthEnv } from "../auth/session";
import { isBagItemId } from "../game/inventory";
import { apiError } from "../http/errors";
import { canThrowAway } from "../shared/discards";
import { itemName } from "../shared/items";
import { toolInfo } from "../shared/tools";
import type { DiscardResponse } from "../shared/types";
import { onlyWorn, wearing } from "./avatars";
import { backpack } from "./barns";
import { battleCheck } from "./battle";
import { toolsAfter, toolsNow } from "./tools";

// Throwing things away, docs/design/items.md (ITEM-7), at POST /api/v1/me/inventory/discards.

export async function throwAway(c: Context<AuthEnv>) {
  const input = (await c.req.json().catch(() => null)) as { itemId?: unknown; quantity?: unknown; toolId?: unknown } | null;
  const itemId = input?.itemId;
  const n = input?.quantity;
  if (!isBagItemId(itemId)) return apiError(c, 400, "bad_request", "No such item");
  if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 1) return apiError(c, 400, "bad_request", "Bad quantity");
  if (!canThrowAway(itemId)) return apiError(c, 400, "bad_request", `${itemName(itemId)} can't be thrown away.`);
  const farmId = c.get("farmId");
  const blocked = await battleCheck(c, farmId);
  if (blocked) return blocked;
  const DB = c.env.DB;
  const none = () => apiError(c, 409, "not_enough", "You don't have that many.");

  const tool = toolInfo(itemId);
  let changed: number;
  if (tool) {
    const toolId = input?.toolId ?? null;
    if (n > 1) return apiError(c, 400, "bad_request", "One at a time.");
    if (toolId !== null && typeof toolId !== "string") return apiError(c, 400, "bad_request", "No such tool");
    const these = (await toolsNow(c, farmId)).filter((t) => t.itemId === itemId && t.id === toolId);
    if (!these.length) return none();
    // Of several new ones, another just like it stays in use.
    const lastInUse = these.some((t) => t.inUse) && these.reduce((sum, t) => sum + t.count, 0) === 1;
    // This very tool is still there or, for a new one, a new one is: every statement checks it before its row goes.
    const there = toolId
      ? "exists (select 1 from tools where id = ?3 and farm_id = ?1 and item_id = ?2)"
      : "?3 is null and (select sum(quantity) from inventory where farm_id = ?1 and item_id = ?2) > (select count(*) from tools where farm_id = ?1 and item_id = ?2)";
    const step = (sql: string) => DB.prepare(sql).bind(farmId, itemId, toolId);
    const pick = lastInUse
      ? [
          step(`insert into tool_picks (farm_id, kind, item_id, tool_id) select ?1, '${tool.kind}', null, null where ${there}
                on conflict (farm_id, kind) do update set item_id = null, tool_id = null`),
        ]
      : [];
    const results = await DB.batch([
      ...pick,
      // One statement for the stack's last one and one for the rest: only one of them can match (deleted before subtracting).
      step(`delete from inventory where farm_id = ?1 and item_id = ?2 and quantity = 1 and ${there}`),
      step(`update inventory set quantity = quantity - 1 where farm_id = ?1 and item_id = ?2 and quantity > 1 and ${there}`),
      step("delete from tools where id = ?3 and farm_id = ?1 and item_id = ?2"),
    ]);
    changed = results[pick.length]!.meta.changes + results[pick.length + 1]!.meta.changes;
  } else {
    const [last, some] = await DB.batch([
      DB.prepare(`delete from inventory where farm_id = ?1 and item_id = ?2 and quantity = ?3 and ${wearing(itemId)} = 0`).bind(farmId, itemId, n),
      DB.prepare("update inventory set quantity = quantity - ?3 where farm_id = ?1 and item_id = ?2 and quantity > ?3").bind(farmId, itemId, n),
    ]);
    changed = last!.meta.changes + some!.meta.changes;
  }
  if (!changed) {
    const dressed = await onlyWorn(DB, farmId, itemId, n); // AVATAR-28
    return dressed ? apiError(c, 409, "being_worn", dressed) : none();
  }
  const body: DiscardResponse = { itemId, quantity: n, items: await backpack(c, farmId), ...(tool ? await toolsAfter(c, farmId) : {}) };
  return c.json(body);
}
