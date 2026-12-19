import { eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { characters } from "../db/schema";
import { dateOf } from "../game/calendar";
import { SLEEP_DAYS } from "../game/sleep";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { battleCheck } from "./battle";
import type { SleepResponse } from "../shared/types";

// Sleep, docs/specs/022-sleep.md. Mounted at /api/v1/me/sleep, behind the session check.
export function sleepRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.post("/", async (c) => {
    // Spec 039 rule 2: no sleeping during a battle.
    const blocked = await battleCheck(c, c.get("farmId"));
    if (blocked) return blocked;
    // Rule 3: one statement, so the day and the refill are saved together. It does in SQL what
    // afterSleep() in game/sleep.ts describes.
    const [row] = await getDb(c.env.DB)
      .update(characters)
      .set({
        dayCount: sql`${characters.dayCount} + ${SLEEP_DAYS}`,
        energy: sql`${characters.energyMax}`,
        health: sql`${characters.healthMax}`,
      })
      .where(eq(characters.farmId, c.get("farmId")))
      .returning();
    if (!row) return apiError(c, 404, "not_found", "No character yet");
    const body: SleepResponse = { stats: toStats(row), date: dateOf(row.dayCount) };
    return c.json(body);
  });

  return routes;
}
