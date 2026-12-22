import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { toolInfo } from "../shared/tools";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { inventory } from "../db/schema";
import { MERCHANTS, STARTERS, type MerchantId, isPurchaseQuantity, isSaleQuantity, priceAt, stockFor, stockPrice } from "../game/merchants";
import { dateOf } from "../game/calendar";
import { characters } from "../db/schema";
import type { Context } from "hono";
import { inventoryView } from "../game/inventory";
import { apiError } from "../http/errors";
import type { ItemId } from "../shared/items";
import type { MerchantResponse, PurchaseResponse, SaleResponse } from "../shared/types";

// The town's merchants: Gill McReel (docs/design/town.md) at /api/v1/me/gill, Rocky McPebble (docs/design/town.md) at
// /api/v1/me/rocky and Petunia McSprout (docs/design/town.md) at /api/v1/me/petunia, behind the session check.

/** The player's month, for what is in stock (Sprong before a character exists). */
async function monthOf(c: Context<AuthEnv>) {
  const character = await getDb(c.env.DB).query.characters.findFirst({ where: eq(characters.farmId, c.get("farmId")) });
  return dateOf(character?.dayCount ?? 0).month;
}
const NAMES: Record<MerchantId, string> = { gill: "Gill", rocky: "Rocky", petunia: "Petunia", timber: "Timber", marnie: "Marnie", daisy: "Daisy" };

/** Takes the Gold if they have it; the last Gold's row is deleted (the inventory never holds a 0). */
const payGold = (c: Context<AuthEnv>, farmId: string, cost: number) => [
  c.env.DB.prepare("delete from inventory where farm_id = ?1 and item_id = 'gold' and quantity = ?2").bind(farmId, cost),
  c.env.DB.prepare("update inventory set quantity = quantity - ?2 where farm_id = ?1 and item_id = 'gold' and quantity > ?2").bind(farmId, cost),
];

export function merchantRoutes(merchant: MerchantId) {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const month = await monthOf(c);
    const body: MerchantResponse = {
      prices: Object.entries(MERCHANTS[merchant]).map(([itemId, price]) => ({ itemId: itemId as ItemId, price })),
      stock: stockFor(merchant, month),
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
    const price = priceAt(merchant, input.itemId);
    if (price === null) return apiError(c, 400, "not_for_sale", `${NAMES[merchant]} doesn't buy that.`);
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
      // Delete before subtracting: subtracting first could leave exactly N, which the delete
      // would then remove (selling 2 of 4 lost all 4; bug 2026-12-19).
      c.env.DB.prepare("delete from inventory where farm_id = ?1 and item_id = ?2 and quantity = ?3").bind(farmId, itemId, quantity),
      c.env.DB.prepare("update inventory set quantity = quantity - ?3 where farm_id = ?1 and item_id = ?2 and quantity > ?3").bind(
        farmId,
        itemId,
        quantity,
      ),
    ]);
    if (!paid!.meta.changes) return apiError(c, 409, "not_enough", "You don't have that many.");

    const rows = await getDb(c.env.DB)
      .select({ itemId: inventory.itemId, quantity: inventory.quantity })
      .from(inventory)
      .where(eq(inventory.farmId, farmId));
    const body: SaleResponse = { itemId, quantity, goldEarned: gold, items: inventoryView(rows) };
    return c.json(body);
  });

  // docs/design/town.md: a starter tool, free, only if the player has none. One statement: it adds the tool
  // only if there is no row for it, so two requests at once never give two.
  // docs/design/town.md: anything else in stock costs Gold, taken in the same batch as the items are added.
  routes.post("/purchases", async (c) => {
    let input: { itemId?: unknown; quantity?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const quantity = input.quantity ?? 1;
    if (!isPurchaseQuantity(quantity)) return apiError(c, 400, "bad_request", "Bad quantity");
    const price = stockPrice(merchant, input.itemId, await monthOf(c));
    if (price === null) return apiError(c, 400, "not_for_sale", "That isn't for sale here.");
    const itemId = input.itemId as ItemId;
    const farmId = c.get("farmId");

    if (itemId === STARTERS[merchant]) {
      if (quantity !== 1) return apiError(c, 400, "bad_request", "One at a time.");
      const added = await c.env.DB.prepare(
        "insert into inventory (farm_id, item_id, quantity) values (?, ?, 1) on conflict (farm_id, item_id) do nothing",
      )
        .bind(farmId, itemId)
        .run();
      if (!added.meta.changes) return apiError(c, 409, "already_have", "You already have one.");
    } else if (toolInfo(itemId)) {
      // TOWN-7: a better tool, one of each. The plain insert fails if they have it, which undoes
      // the whole batch, so two requests at once never charge twice.
      if (quantity !== 1) return apiError(c, 400, "bad_request", "One at a time.");
      const owned = () => c.env.DB.prepare("select 1 from inventory where farm_id = ? and item_id = ?").bind(farmId, itemId).first();
      if (await owned()) return apiError(c, 409, "already_have", "You already have one.");
      try {
        const [added] = await c.env.DB.batch([
          c.env.DB.prepare("insert into inventory (farm_id, item_id, quantity) select farm_id, ?2, 1 from inventory where farm_id = ?1 and item_id = 'gold' and quantity >= ?3").bind(farmId, itemId, price),
          ...payGold(c, farmId, price),
        ]);
        if (!added!.meta.changes) return apiError(c, 409, "not_enough_gold", "Not enough Gold.");
      } catch (error) {
        if (await owned()) return apiError(c, 409, "already_have", "You already have one.");
        throw error;
      }
    } else {
      // Every statement carries the same "has the Gold" condition, read before anything changes;
      // the last Gold's row is deleted (the inventory never holds a 0).
      const cost = price * quantity;
      const [added] = await c.env.DB.batch([
        c.env.DB.prepare(
          `insert into inventory (farm_id, item_id, quantity)
             select ?1, ?2, ?3 where exists (select 1 from inventory where farm_id = ?1 and item_id = 'gold' and quantity >= ?4)
           on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
        ).bind(farmId, itemId, quantity, cost),
        ...payGold(c, farmId, cost),
      ]);
      if (!added!.meta.changes) return apiError(c, 409, "not_enough_gold", "Not enough Gold.");
    }
    const rows = await getDb(c.env.DB)
      .select({ itemId: inventory.itemId, quantity: inventory.quantity })
      .from(inventory)
      .where(eq(inventory.farmId, farmId));
    const body: PurchaseResponse = { itemId, quantity, goldSpent: price * quantity, items: inventoryView(rows) };
    return c.json(body);
  });

  return routes;
}
