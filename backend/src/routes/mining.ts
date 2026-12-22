import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { characters, inventory } from "../db/schema";
import { dateOf } from "../game/calendar";
import type { RandomInt } from "../game/character";
import { SWING_ENERGY, findOutcome, rollSwing, swingRefusal, tunnelOf } from "../game/mining";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { battleCheck, maybeStartBattle } from "./battle";
import { MONTH_NAMES } from "../shared/months";
import type { Month, SwingResponse } from "../shared/types";
import { spendEnergyAndAdd, statColumns } from "./energy-action";
import { progressAfter, totalXp } from "./skills";
import { levelOf } from "../game/skills";

// Mining, docs/design/gathering.md. Mounted under /api/v1/me/mining, behind the session check.

export const TOO_TIRED_TO_MINE = `Too tired to mine. You need ${SWING_ENERGY} energy.`;
export const NO_PICKAXE = "You need a pickaxe.";

export function miningRoutes(randomInt: RandomInt, battleInt: RandomInt = () => 19, now: () => number = Date.now) {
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
    // docs/design/combat.md: no gathering during a battle.
    const blocked = await battleCheck(c, farmId);
    if (blocked) return blocked;
    const pickaxe = await db.query.inventory.findFirst({
      where: and(eq(inventory.farmId, farmId), eq(inventory.itemId, "pickaxe")),
    });
    const month = dateOf(character.dayCount).month;
    const refusal = swingRefusal({ tunnel, month, hasPickaxe: !!pickaxe && pickaxe.quantity >= 1, energy: character.energy });
    if (refusal === "out_of_season") return apiError(c, 409, refusal, `This tunnel is closed until ${MONTH_NAMES[tunnel.month]}.`);
    if (refusal === "no_pickaxe") return apiError(c, 409, refusal, NO_PICKAXE);
    if (refusal === "too_tired") return apiError(c, 409, refusal, TOO_TIRED_TO_MINE);

    const before = await totalXp(c, farmId, "mining"); // docs/design/skills.md
    const { d100, d10 } = rollSwing(randomInt, c.get("realMonth"), levelOf(before));
    const found = findOutcome(tunnel, d10, c.get("realMonth"));
    // COMBAT-1: only a go that finds nothing can meet a monster (the energy is spent once).
    const started = found ? null : await maybeStartBattle(c, farmId, "mining", tunnel.id, SWING_ENERGY, battleInt, now);
    if (started instanceof Response) return started;
    if (started) return c.json({ roll: 0, d10: null, d6: null, find: null, stats: started.stats, battle: started.battle, ...(await progressAfter(c, farmId, "mining", before)) } satisfies SwingResponse);

    // Rule 4: the find and the energy are saved together (see energy-action.ts).
    const updated = await spendEnergyAndAdd(c, farmId, SWING_ENERGY, found, "mining");
    if (!updated) return apiError(c, 409, "too_tired", TOO_TIRED_TO_MINE);
    const body: SwingResponse = { roll: d100, d10, d6: null, find: found, stats: toStats(statColumns(updated), c.get("realMonth")), ...(await progressAfter(c, farmId, "mining", before)) };
    return c.json(body);
  });

  return routes;
}
