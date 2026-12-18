import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { type AuthEnv, requireSession } from "../auth/session";
import { getDb } from "../db/client";
import { inventory } from "../db/schema";
import { inventoryView } from "../game/inventory";
import type { InventoryResponse } from "../shared/types";

// Inventory, docs/specs/008-inventory.md. Read only for now; the server owns every amount.
export function inventoryRoutes(now: () => number) {
  const routes = new Hono<AuthEnv>();
  routes.use("*", requireSession(now));

  routes.get("/", async (c) => {
    const rows = await getDb(c.env.DB)
      .select({ itemId: inventory.itemId, quantity: inventory.quantity })
      .from(inventory)
      .where(eq(inventory.farmId, c.get("farmId")));
    const body: InventoryResponse = { items: inventoryView(rows) };
    return c.json(body);
  });

  return routes;
}
