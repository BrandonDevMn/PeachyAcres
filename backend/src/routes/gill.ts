import { eq } from "drizzle-orm";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { inventory } from "../db/schema";
import { GILL_PRICES, gillPrice, isSaleQuantity } from "../game/gill";
import { inventoryView } from "../game/inventory";
import { apiError } from "../http/errors";
import type { ItemId } from "../shared/items";
import type { GillResponse, SaleResponse } from "../shared/types";

// Gill McReel, docs/specs/023-gill-mcreel.md. Mounted under /api/v1/me/gill, behind the session
// check.
export function gillRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.get("/", (c) => {
    const body: GillResponse = {
      prices: Object.entries(GILL_PRICES).map(([itemId, price]) => ({ itemId: itemId as ItemId, price: price! })),
    };
    return c.json(body);
  });

  routes.post("/sales", async (c) => {
    let input: { itemId?: unknown; quantity?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    if (!isSaleQuantity(input.quantity)) return apiError(c, 400, "bad_request", "Bad quantity");
    const price = gillPrice(input.itemId);
    if (price === null) return apiError(c, 400, "not_for_sale", "Gill doesn't buy that.");
    const itemId = input.itemId as ItemId;
    const quantity = input.quantity;
    const farmId = c.get("farmId");
    const gold = quantity * price;

    // Rule 3: the fish go and the Gold comes in one transaction. Every statement carries the same
    // "has at least N" condition (read before anything changes), so either all happen or none,
    // and two sales at once can never sell more than the player has. The inventory never holds a
    // 0, so selling the last ones deletes the row.
    const has = `select 1 from inventory where farm_id = ?1 and item_id = ?2 and quantity >= ?3`;
    const [paid] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity)
           select ?1, 'gold', ?4 where exists (${has})
         on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
      ).bind(farmId, itemId, quantity, gold),
      c.env.DB.prepare("update inventory set quantity = quantity - ?3 where farm_id = ?1 and item_id = ?2 and quantity > ?3").bind(
        farmId,
        itemId,
        quantity,
      ),
      c.env.DB.prepare("delete from inventory where farm_id = ?1 and item_id = ?2 and quantity = ?3").bind(farmId, itemId, quantity),
    ]);
    if (!paid!.meta.changes) return apiError(c, 409, "not_enough", "You don't have that many.");

    const rows = await getDb(c.env.DB)
      .select({ itemId: inventory.itemId, quantity: inventory.quantity })
      .from(inventory)
      .where(eq(inventory.farmId, farmId));
    const body: SaleResponse = { itemId, quantity, goldEarned: gold, items: inventoryView(rows) };
    return c.json(body);
  });

  return routes;
}
