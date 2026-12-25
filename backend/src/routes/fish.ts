import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { type FishId, isFish } from "../shared/fish";
import type { FishResponse } from "../shared/types";

// The Fishe-dex, docs/design/fishing.md (FISH-10): which fish a farm has ever had. A row in fish_catches means it has; its count is
// the ones they caught themselves (FISH-8). Mounted under /api/v1/me/fish, behind the session check.

/**
 * For the end of a batch that may have put a fish in the Bag: says they've had one, if it's there. It changes a row only the first
 * time, so `meta.changes` is whether this was their first.
 */
export const hadStatement = (db: D1Database, farmId: string, fish: FishId): D1PreparedStatement =>
  db
    .prepare(
      `insert into fish_catches (farm_id, item_id, caught) select ?1, ?2, 0 where exists (select 1 from inventory where farm_id = ?1 and item_id = ?2)
       on conflict do nothing`,
    )
    .bind(farmId, fish);

export function fishRoutes() {
  const routes = new Hono<AuthEnv>();
  routes.get("/", async (c) => {
    const { results } = await c.env.DB.prepare("select item_id as id from fish_catches where farm_id = ?").bind(c.get("farmId")).all<{ id: string }>();
    return c.json({ had: results.map((r) => r.id).filter(isFish) } satisfies FishResponse);
  });
  return routes;
}
