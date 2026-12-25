import { and, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { characters, chickens, coopTroughs, cows, dogs, fieldSlots, plotSlots, troughs } from "../db/schema";
import { DAYS_PER_MONTH, dateOf } from "../game/calendar";
import { KENNEL_SPOTS } from "../game/dogs";
import { SLEEP_DAYS } from "../game/sleep";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { battleCheck } from "./battle";
import type { SleepResponse } from "../shared/types";

// Sleep, docs/design/time.md. Mounted at /api/v1/me/sleep, behind the session check.
export function sleepRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.post("/", async (c) => {
    // docs/design/combat.md: no sleeping during a battle.
    const blocked = await battleCheck(c, c.get("farmId"));
    if (blocked) return blocked;
    // Rule 3: one statement, so the day and the refill are saved together. It does in SQL what
    // afterSleep() in game/sleep.ts describes.
    const db = getDb(c.env.DB);
    const farmId = c.get("farmId");
    // docs/design/animals.md: in the same batch, every cow in a barn with a full trough is fed for the new day,
    // and those troughs empty.
    // FARM-9: on a season's first morning every plant is gone; the day has already moved on by then.
    const seasonTurned = sql`(select ${characters.dayCount} from ${characters} where ${characters.farmId} = ${farmId}) % ${sql.raw(String(DAYS_PER_MONTH))} = 0`;
    const [rows, , , , , , , inPlot1, inOthers] = await db.batch([
      db
        .update(characters)
        .set({
          dayCount: sql`${characters.dayCount} + ${SLEEP_DAYS}`,
          // docs/design/time.md: to this month's maximum (energyMaxFor/healthMaxFor in game/blessings.ts).
          energy: sql`${characters.energyMax} + (${characters.energyMax} / 10) * ${c.get("realMonth") === 1 ? 1 : 0}`,
          health: sql`${characters.healthMax} + (${characters.healthMax} / 10) * ${c.get("realMonth") === 2 ? 1 : 0}`,
        })
        .where(eq(characters.farmId, farmId))
        .returning(),
      db
        .update(cows)
        .set({ fedDay: sql`(select ${characters.dayCount} from ${characters} where ${characters.farmId} = ${farmId})` })
        .where(and(eq(cows.farmId, farmId), sql`${cows.barn} in (select ${troughs.barn} from ${troughs} where ${troughs.farmId} = ${farmId} and ${troughs.full} = 1)`)),
      db.update(troughs).set({ full: 0 }).where(eq(troughs.farmId, farmId)),
      // docs/design/animals.md: the same for chickens in coops.
      db
        .update(chickens)
        .set({ fedDay: sql`(select ${characters.dayCount} from ${characters} where ${characters.farmId} = ${farmId})` })
        .where(and(eq(chickens.farmId, farmId), sql`${chickens.coop} in (select ${coopTroughs.coop} from ${coopTroughs} where ${coopTroughs.farmId} = ${farmId} and ${coopTroughs.full} = 1)`)),
      db.update(coopTroughs).set({ full: 0 }).where(eq(coopTroughs.farmId, farmId)),
      // docs/design/dogs.md DOG-10: the same for every dog in a kennel with a full trough.
      db
        .update(dogs)
        .set({ fedDay: sql`(select ${characters.dayCount} from ${characters} where ${characters.farmId} = ${farmId})` })
        .where(and(eq(dogs.farmId, farmId), sql`(${dogs.bed} - 1) / ${sql.raw(String(KENNEL_SPOTS))} in (select (d.bed - 1) / ${sql.raw(String(KENNEL_SPOTS))} from dogs d where d.farm_id = ${farmId} and d.trough_full = 1)`)),
      db.update(dogs).set({ troughFull: 0 }).where(eq(dogs.farmId, farmId)),
      db.delete(fieldSlots).where(and(eq(fieldSlots.farmId, farmId), seasonTurned)).returning({ slot: fieldSlots.slot }),
      db.delete(plotSlots).where(and(eq(plotSlots.farmId, farmId), seasonTurned)).returning({ slot: plotSlots.slot }),
    ]);
    const row = rows[0];
    if (!row) return apiError(c, 404, "not_found", "No character yet");
    const body: SleepResponse = { stats: toStats(row, c.get("realMonth")), date: dateOf(row.dayCount), ...(inPlot1.length + inOthers.length > 0 ? { plantsDone: dateOf(row.dayCount - SLEEP_DAYS).month } : {}) };
    return c.json(body);
  });

  return routes;
}
