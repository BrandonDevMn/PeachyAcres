import { eq } from "drizzle-orm";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { characters } from "../db/schema";
import { dateOf } from "../game/calendar";
import type { RandomInt } from "../game/character";
import { castRefusal, pondOf, rollCast } from "../game/fishing";
import { pickOne } from "../shared/tools";
import { toolInUse, toolsAfter } from "./tools";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { battleCheck } from "./battle";
import { spendEnergyAndAdd, statColumns } from "./energy-action";
import type { CastResponse } from "../shared/types";
import { progressAfter, totalXp } from "./skills";
import { levelOf } from "../game/skills";

// Fishing, docs/design/fishing.md and gathering.md. Mounted under /api/v1/me/fishing,
// behind the session check.

export const tooTiredToFish = (energy: number) => `Too tired to fish. You need ${energy} energy.`;
export const NO_POLE_MESSAGE = "You need a fishing pole.";

export function fishingRoutes(randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  routes.post("/casts", async (c) => {
    let input: { spotId?: unknown }; // old pages send a stage too, which means nothing now (FISH-1)
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const farmId = c.get("farmId");
    const db = getDb(c.env.DB);

    const character = await db.query.characters.findFirst({ where: eq(characters.farmId, farmId) });
    if (!character) return apiError(c, 404, "not_found", "No character yet");
    if (!pondOf(input.spotId)) return apiError(c, 404, "not_found", "No such fishing spot");
    // docs/design/combat.md: no gathering during a battle.
    const blocked = await battleCheck(c, farmId);
    if (blocked) return blocked;
    const held = await toolInUse(c, farmId, "fishing-pole"); // GATHER-8
    const pole = held === "none_picked" ? null : held;
    const refusal = castRefusal({ pole, energy: character.energy });
    if (held === "none_picked") return apiError(c, 409, "no_tool_picked", pickOne("fishing-pole"));
    if (refusal === "no_fishing_pole" || !pole) return apiError(c, 409, "no_fishing_pole", NO_POLE_MESSAGE);
    if (refusal === "too_tired") return apiError(c, 409, "too_tired", tooTiredToFish(pole.energyPerGo));

    const before = await totalXp(c, farmId, "fishing"); // docs/design/skills.md
    const { d100, caught } = rollCast(randomInt, { month: c.get("realMonth"), season: dateOf(character.dayCount).month, level: levelOf(before), pole });
    const finds = caught ? [{ itemId: caught.fish, quantity: 1 }] : [];
    // GATHER-6, FISH-8: the catch, its count and the energy are saved together (see energy-action.ts).
    const updated = await spendEnergyAndAdd(c, farmId, pole, finds, "fishing", false, caught?.fish);
    // Another cast took the last energy between the check and now.
    if (!updated) return apiError(c, 409, "too_tired", tooTiredToFish(pole.energyPerGo));

    const body: CastResponse = {
      roll: d100,
      d6: null,
      catch: finds[0] ?? null,
      finds,
      ...(caught && { rarity: caught.rarity }), // FISH-3
      ...(updated.first_fish && { first: true }), // FISH-10
      stats: toStats(statColumns(updated), c.get("realMonth")),
      ...(await progressAfter(c, farmId, "fishing", before)), ...(await toolsAfter(c, farmId, pole)), // docs/design/skills.md
    };
    return c.json(body);
  });

  return routes;
}
