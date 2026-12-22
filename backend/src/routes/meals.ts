import type { Context } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { gainOf, isFull } from "../game/food";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { foodInfo } from "../shared/food";
import { type ItemId, itemName } from "../shared/items";
import type { MealResponse } from "../shared/types";
import { backpack, take } from "./barns";
import { battleCheck } from "./battle";
import { statColumns } from "./energy-action";

// Eating from the Bag, docs/design/kitchen.md (COOK-4 to COOK-6), at POST /api/v1/me/inventory/meals. In a
// battle it's a turn instead (routes/battle.ts).

export const FULL = "You're full. Your health and energy are at their maximum.";

export async function eat(c: Context<AuthEnv>) {
  const input = (await c.req.json().catch(() => null)) as { itemId?: unknown } | null;
  const food = foodInfo(input?.itemId);
  if (!food) return apiError(c, 400, "bad_request", "That isn't food");
  const itemId = input!.itemId as ItemId;
  const farmId = c.get("farmId");
  const blocked = await battleCheck(c, farmId);
  if (blocked) return blocked;
  const row = await c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
  if (!row) return apiError(c, 404, "not_found", "No character yet");
  const stats = toStats(statColumns(row), c.get("realMonth"));
  if (isFull(stats)) return apiError(c, 409, "not_hungry", FULL);
  const gain = gainOf(food, stats);
  const mark = randomToken();
  // The character first, only as this request saw it and with the food there; then the food, by the mark.
  const [ate] = await c.env.DB.batch<Record<string, number>>([
    c.env.DB.prepare(
      `update characters set health = health + ?4, energy = energy + ?5, meal_mark = ?2 where farm_id = ?1 and health = ?6 and energy = ?7
         and exists (select 1 from inventory where farm_id = ?1 and item_id = ?3) returning *`,
    ).bind(farmId, mark, itemId, gain.health, gain.energy, row.health!, row.energy!),
    ...take(c, farmId, mark, itemId, 1, "exists (select 1 from characters where farm_id = ?1 and meal_mark = ?2)"),
  ]);
  const after = ate!.results[0];
  if (!after) return apiError(c, 409, "not_enough", `You have no ${itemName(itemId)} to eat, or something else just changed. Try again.`);
  const body: MealResponse = { itemId, ...gain, stats: toStats(statColumns(after), c.get("realMonth")), items: await backpack(c, farmId) };
  return c.json(body);
}
