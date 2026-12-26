import { eq } from "drizzle-orm";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { inventory } from "../db/schema";
import { inventoryView } from "../game/inventory";
import { apiError } from "../http/errors";
import { clothesFor } from "../shared/avatar";
import { balance } from "../shared/balance";
import type { MerchantResponse, PurchaseResponse } from "../shared/types";
import { monthOf, payGold } from "./merchant";

// Seams Right, Taylor Hemmings' shop, at /api/v1/me/taylor (docs/design/town.md TOWN-8, TOWN-9). Clothes only, one at a time.

export function clothierRoutes() {
  const routes = new Hono<AuthEnv>();
  const price = balance.shops.clothesPrice;

  routes.get("/", async (c) => {
    const body: MerchantResponse = { prices: [], stock: clothesFor(await monthOf(c)).map(({ id }) => ({ itemId: id, price })) };
    return c.json(body);
  });

  routes.post("/purchases", async (c) => {
    let input: { itemId?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const piece = clothesFor(await monthOf(c)).find(({ id }) => id === input.itemId);
    if (!piece) return apiError(c, 400, "not_for_sale", "That isn't for sale here.");
    const farmId = c.get("farmId");
    // Both parts carry the same "has the Peachies" condition, read before anything changes.
    const [added] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity)
           select ?1, ?2, 1 where exists (select 1 from inventory where farm_id = ?1 and item_id = 'gold' and quantity >= ?3)
         on conflict (farm_id, item_id) do update set quantity = quantity + 1`,
      ).bind(farmId, piece.id, price),
      ...payGold(c, farmId, price),
    ]);
    if (!added!.meta.changes) return apiError(c, 409, "not_enough_gold", "Not enough Peachies.");
    const rows = await getDb(c.env.DB).select({ itemId: inventory.itemId, quantity: inventory.quantity }).from(inventory).where(eq(inventory.farmId, farmId));
    const body: PurchaseResponse = { itemId: piece.id, quantity: 1, goldSpent: price, items: inventoryView(rows) };
    return c.json(body);
  });

  return routes;
}
