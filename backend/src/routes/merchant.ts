import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { toolInfo } from "../shared/tools";
import { enchanted } from "../shared/magic";
import { type BuyerId, toolPrice } from "../shared/selling";
import { onlyWorn, wearing } from "./avatars";
import { battleCheck } from "./battle";
import { dropTool, pickIfFirst, toolsAfter } from "./tools";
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

// The town's merchants: Gill Netter (docs/design/town.md) at /api/v1/me/gill, Rocky Rhodes (docs/design/town.md) at
// /api/v1/me/rocky and Petunia Potts (docs/design/town.md) at /api/v1/me/petunia, behind the session check.

/** The player's month, for what is in stock (Sprong before a character exists). */
export async function monthOf(c: Context<AuthEnv>) {
  const character = await getDb(c.env.DB).query.characters.findFirst({ where: eq(characters.farmId, c.get("farmId")) });
  return dateOf(character?.dayCount ?? 0).month;
}
const NAMES: Record<BuyerId, string> = { gill: "Gill", rocky: "Rocky", petunia: "Petunia", walter: "Walter", marnie: "Marnie", daisy: "Daisy", taylor: "Taylor", brewce: "Brewce" };

/** Takes the Peachies if they have it; the last Peachies' row is deleted (the inventory never holds a 0). */
export const payGold = (c: Context<AuthEnv>, farmId: string, cost: number) => [
  c.env.DB.prepare("delete from inventory where farm_id = ?1 and item_id = 'gold' and quantity = ?2").bind(farmId, cost),
  c.env.DB.prepare("update inventory set quantity = quantity - ?2 where farm_id = ?1 and item_id = 'gold' and quantity > ?2").bind(farmId, cost),
];

const bagOf = async (c: Context<AuthEnv>, farmId: string) =>
  inventoryView(await getDb(c.env.DB).select({ itemId: inventory.itemId, quantity: inventory.quantity }).from(inventory).where(eq(inventory.farmId, farmId)));

/** TOWN-2: what someone buys, and for how much. */
export const pricesOf = (buyer: BuyerId) => Object.entries(MERCHANTS[buyer]).map(([itemId, price]) => ({ itemId: itemId as ItemId, price }));

/** TOWN-3, TOWN-11: selling to anyone in town who buys something. */
export function saleRoutes(merchant: BuyerId) {
  const routes = new Hono<AuthEnv>();

  routes.post("/sales", async (c) => {
    let input: { itemId?: unknown; quantity?: unknown; toolId?: unknown };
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
    const tool = toolInfo(itemId);
    if (tool) {
      const toolId = input.toolId ?? null;
      if (quantity !== 1) return apiError(c, 400, "bad_request", "One at a time.");
      if (toolId !== null && typeof toolId !== "string") return apiError(c, 400, "bad_request", "No such tool");
      const blocked = await battleCheck(c, farmId); // a Sword isn't sold in the middle of a fight
      if (blocked) return blocked;
      let paid = 0;
      const sold = await dropTool(c, farmId, tool, toolId, (owned) => (paid = toolPrice(price, owned, enchanted(itemId, owned.rune)!)));
      if (!sold) return apiError(c, 409, "not_enough", "You don't have that many.");
      const body: SaleResponse = { itemId, quantity, goldEarned: paid, items: await bagOf(c, farmId), ...(await toolsAfter(c, farmId)) };
      return c.json(body);
    }
    const gold = quantity * price;

    // Rule 3: the fish go and the Peachies come in one transaction. Every statement carries the same
    // "has at least N" condition (read before anything changes), so either all happen or none,
    // and two sales at once can never sell more than the player has. The inventory never holds a
    // 0, so selling the last ones deletes the row.
    // AVATAR-28: not the last one of something worn.
    const has = `select 1 from inventory where farm_id = ?1 and item_id = ?2 and quantity >= ?3 + ${wearing(itemId)}`;
    const [paid] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity)
           select ?1, 'gold', ?4 where exists (${has})
         on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
      ).bind(farmId, itemId, quantity, gold),
      // Delete before subtracting: subtracting first could leave exactly N, which the delete
      // would then remove (selling 2 of 4 lost all 4; bug 2026-12-19).
      c.env.DB.prepare(`delete from inventory where farm_id = ?1 and item_id = ?2 and quantity = ?3 and ${wearing(itemId)} = 0`).bind(farmId, itemId, quantity),
      c.env.DB.prepare("update inventory set quantity = quantity - ?3 where farm_id = ?1 and item_id = ?2 and quantity > ?3").bind(
        farmId,
        itemId,
        quantity,
      ),
    ]);
    if (!paid!.meta.changes) {
      const dressed = await onlyWorn(c.env.DB, farmId, itemId, quantity);
      return dressed ? apiError(c, 409, "being_worn", dressed) : apiError(c, 409, "not_enough", "You don't have that many.");
    }
    const body: SaleResponse = { itemId, quantity, goldEarned: gold, items: await bagOf(c, farmId) };
    return c.json(body);
  });

  return routes;
}

export function merchantRoutes(merchant: MerchantId) {
  const routes = saleRoutes(merchant);

  routes.get("/", async (c) => {
    const month = await monthOf(c);
    const body: MerchantResponse = {
      prices: pricesOf(merchant),
      stock: stockFor(merchant, month),
    };
    return c.json(body);
  });

  // TOWN-4: a Trusty tool, free, only if the player hasn't got it, whatever else they have. One statement: it adds the
  // tool only if there is none, so two requests at once never give two.
  // docs/design/town.md: anything else in stock costs Peachies, taken in the same batch as the items are added.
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

    // Tools come one at a time, each a new one.
    if (toolInfo(itemId) && quantity !== 1) return apiError(c, 400, "bad_request", "One at a time.");
    if (itemId === STARTERS[merchant]) {
      const added = await c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity)
           select ?1, ?2, 1 where not exists (select 1 from inventory where farm_id = ?1 and item_id = ?2)`,
      )
        .bind(farmId, itemId)
        .run();
      if (!added.meta.changes) return apiError(c, 409, "already_have", "You already have one.");
    } else {
      // Every statement carries the same "has the Peachies" condition, read before anything changes;
      // the last Peachies' row is deleted (the inventory never holds a 0).
      const cost = price * quantity;
      const [added] = await c.env.DB.batch([
        c.env.DB.prepare(
          `insert into inventory (farm_id, item_id, quantity)
             select ?1, ?2, ?3 where exists (select 1 from inventory where farm_id = ?1 and item_id = 'gold' and quantity >= ?4)
           on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
        ).bind(farmId, itemId, quantity, cost),
        ...payGold(c, farmId, cost),
      ]);
      if (!added!.meta.changes) return apiError(c, 409, "not_enough_gold", "Not enough Peachies.");
    }
    await pickIfFirst(c, farmId, itemId); // SKILL-13
    const rows = await getDb(c.env.DB)
      .select({ itemId: inventory.itemId, quantity: inventory.quantity })
      .from(inventory)
      .where(eq(inventory.farmId, farmId));
    const body: PurchaseResponse = { itemId, quantity, goldSpent: price * quantity, items: inventoryView(rows), ...(toolInfo(itemId) ? await toolsAfter(c, farmId) : {}) };
    return c.json(body);
  });

  return routes;
}
