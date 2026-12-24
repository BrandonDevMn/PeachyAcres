import { eq } from "drizzle-orm";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { inventory } from "../db/schema";
import { inventoryView } from "../game/inventory";
import { toolsNow } from "./tools";
import { throwAway } from "./discards";
import { eat } from "./meals";
import type { InventoryResponse } from "../shared/types";

// Inventory, docs/design/items.md. The server owns every amount.
// Mounted under /api/v1/me/inventory, behind the session check (docs/tech/backend.md).
export function inventoryRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const rows = await getDb(c.env.DB)
      .select({ itemId: inventory.itemId, quantity: inventory.quantity })
      .from(inventory)
      .where(eq(inventory.farmId, c.get("farmId")));
    const body: InventoryResponse = { items: inventoryView(rows), tools: await toolsNow(c, c.get("farmId")) };
    return c.json(body);
  });

  routes.post("/meals", eat); // docs/design/kitchen.md
  routes.post("/discards", throwAway); // ITEM-7

  return routes;
}
