import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { characters, inventory } from "../db/schema";
import { dateOf } from "../game/calendar";
import type { RandomInt } from "../game/character";
import { CAST_ENERGY, castOutcome, castRefusal, pondOf, rollCast } from "../game/fishing";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import type { CastResponse, Month } from "../shared/types";

// Fishing, docs/specs/020-fishing.md and 021-seasonal-ponds.md. Mounted under /api/v1/me/fishing,
// behind the session check.

export const TOO_TIRED_MESSAGE = "Too tired to fish. You need 10 energy.";
export const NO_POLE_MESSAGE = "You need a fishing pole.";

const MONTH_NAMES: Record<Month, string> = { sprong: "Sprong", soomer: "Soomer", fumble: "Fumble", winturr: "Winturr" };
export const outOfSeasonMessage = (month: Month) => `This pond is closed until ${MONTH_NAMES[month]}.`;

export function fishingRoutes(randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  routes.post("/casts", async (c) => {
    let input: { spotId?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const farmId = c.get("farmId");
    const db = getDb(c.env.DB);

    const character = await db.query.characters.findFirst({ where: eq(characters.farmId, farmId) });
    if (!character) return apiError(c, 404, "not_found", "No character yet");
    const month = dateOf(character.dayCount).month;
    const pond = pondOf(input.spotId, month);
    if (!pond) return apiError(c, 404, "not_found", "No such fishing spot");
    const pole = await db.query.inventory.findFirst({
      where: and(eq(inventory.farmId, farmId), eq(inventory.itemId, "fishing-pole")),
    });
    const refusal = castRefusal({ pond, month, hasPole: !!pole && pole.quantity >= 1, energy: character.energy });
    if (refusal === "out_of_season") return apiError(c, 409, refusal, outOfSeasonMessage(pond.month));
    if (refusal === "no_fishing_pole") return apiError(c, 409, refusal, NO_POLE_MESSAGE);
    if (refusal === "too_tired") return apiError(c, 409, refusal, TOO_TIRED_MESSAGE);

    const { d100, d6 } = rollCast(randomInt);
    const caught = castOutcome(pond, d6);

    // Rule 3.2: the catch and the energy are saved together. Both statements carry the same
    // "energy >= 10" condition and run in one transaction, so either both happen or neither does,
    // and two casts at once can never take energy below 0.
    const statements = [];
    if (caught) {
      statements.push(
        c.env.DB.prepare(
          `insert into inventory (farm_id, item_id, quantity)
             select farm_id, ?, ? from characters where farm_id = ? and energy >= ?
           on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
        ).bind(caught.itemId, caught.quantity, farmId, CAST_ENERGY),
      );
    }
    statements.push(
      c.env.DB.prepare("update characters set energy = energy - ? where farm_id = ? and energy >= ? returning *").bind(
        CAST_ENERGY,
        farmId,
        CAST_ENERGY,
      ),
    );
    const results = await c.env.DB.batch<Record<string, number>>(statements);
    const updated = results.at(-1)!.results[0];
    // Another cast took the last energy between the check and now.
    if (!updated) return apiError(c, 409, "too_tired", TOO_TIRED_MESSAGE);

    const body: CastResponse = {
      roll: d100,
      d6,
      catch: caught,
      stats: toStats({
        energy: updated.energy!,
        energyMax: updated.energy_max!,
        health: updated.health!,
        healthMax: updated.health_max!,
      }),
    };
    return c.json(body);
  });

  return routes;
}
