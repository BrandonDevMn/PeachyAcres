import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { characters, inventory } from "../db/schema";
import { dateOf } from "../game/calendar";
import type { RandomInt } from "../game/character";
import { rollCast } from "../game/fishing";
import { SWING_ENERGY, findOutcome, swingRefusal, tunnelOf } from "../game/mining";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import type { Month, SwingResponse } from "../shared/types";
import { spendEnergyAndAdd, statColumns } from "./energy-action";

// Mining, docs/specs/025-mining.md. Mounted under /api/v1/me/mining, behind the session check.

export const TOO_TIRED_TO_MINE = "Too tired to mine. You need 10 energy.";
export const NO_PICKAXE = "You need a pickaxe.";
const MONTH_NAMES: Record<Month, string> = { sprong: "Sprong", soomer: "Soomer", fumble: "Fumble", winturr: "Winturr" };

export function miningRoutes(randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  routes.post("/swings", async (c) => {
    let input: { tunnelId?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const farmId = c.get("farmId");
    const db = getDb(c.env.DB);
    const character = await db.query.characters.findFirst({ where: eq(characters.farmId, farmId) });
    if (!character) return apiError(c, 404, "not_found", "No character yet");
    const tunnel = tunnelOf(input.tunnelId);
    if (!tunnel) return apiError(c, 404, "not_found", "No such tunnel");
    const pickaxe = await db.query.inventory.findFirst({
      where: and(eq(inventory.farmId, farmId), eq(inventory.itemId, "pickaxe")),
    });
    const month = dateOf(character.dayCount).month;
    const refusal = swingRefusal({ tunnel, month, hasPickaxe: !!pickaxe && pickaxe.quantity >= 1, energy: character.energy });
    if (refusal === "out_of_season") return apiError(c, 409, refusal, `This tunnel is closed until ${MONTH_NAMES[tunnel.month]}.`);
    if (refusal === "no_pickaxe") return apiError(c, 409, refusal, NO_PICKAXE);
    if (refusal === "too_tired") return apiError(c, 409, refusal, TOO_TIRED_TO_MINE);

    const { d100, d6 } = rollCast(randomInt);
    const found = findOutcome(tunnel, d6);
    // Rule 4: the find and the energy are saved together (see energy-action.ts).
    const updated = await spendEnergyAndAdd(c, farmId, SWING_ENERGY, found);
    if (!updated) return apiError(c, 409, "too_tired", TOO_TIRED_TO_MINE);
    const body: SwingResponse = { roll: d100, d6, find: found, stats: toStats(statColumns(updated)) };
    return c.json(body);
  });

  return routes;
}
