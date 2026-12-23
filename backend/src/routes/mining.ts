import { eq } from "drizzle-orm";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { characters } from "../db/schema";
import type { RandomInt } from "../game/character";
import { swingRefusal, tunnelOf } from "../game/mining";
import { rollGo } from "../game/gather";
import { pickOne } from "../shared/tools";
import { toolInUse, toolsAfter } from "./tools";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { battleCheck } from "./battle";
import type { SwingResponse } from "../shared/types";
import { spendEnergyAndAdd, statColumns } from "./energy-action";
import { progressAfter, totalXp } from "./skills";
import { stageAfter, stagePlayed } from "./stages";
import { levelOf } from "../game/skills";

// Mining, docs/design/gathering.md. Mounted under /api/v1/me/mining, behind the session check.

export const tooTiredToMine = (energy: number) => `Too tired to mine. You need ${energy} energy.`;
export const NO_PICKAXE = "You need a pickaxe.";

export function miningRoutes(randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  routes.post("/swings", async (c) => {
    let input: { tunnelId?: unknown; stage?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const farmId = c.get("farmId");
    const db = getDb(c.env.DB);
    const character = await db.query.characters.findFirst({ where: eq(characters.farmId, farmId) });
    if (!character) return apiError(c, 404, "not_found", "No character yet");
    if (!tunnelOf(input.tunnelId)) return apiError(c, 404, "not_found", "No such tunnel");
    // docs/design/combat.md: no gathering during a battle.
    const blocked = await battleCheck(c, farmId);
    if (blocked) return blocked;
    const held = await toolInUse(c, farmId, "pickaxe"); // GATHER-8
    const pickaxe = held === "none_picked" ? null : held;
    const refusal = swingRefusal({ pickaxe, energy: character.energy });
    if (held === "none_picked") return apiError(c, 409, "no_tool_picked", pickOne("pickaxe"));
    if (refusal === "no_pickaxe" || !pickaxe) return apiError(c, 409, "no_pickaxe", NO_PICKAXE);
    if (refusal === "too_tired") return apiError(c, 409, "too_tired", tooTiredToMine(pickaxe.energyPerGo));

    const played = await stagePlayed(c, farmId, "mining", input.stage); // STAGE-7
    if (played instanceof Response) return played;

    const before = await totalXp(c, farmId, "mining"); // docs/design/skills.md
    const { d100, finds } = rollGo(randomInt, { gather: "mining", at: played.at, harder: played.harder, month: c.get("realMonth"), level: levelOf(before), tool: pickaxe });
    // Rule 4: the find and the energy are saved together (see energy-action.ts).
    const updated = await spendEnergyAndAdd(c, farmId, pickaxe, finds, "mining", played.counts);
    if (!updated) return apiError(c, 409, "too_tired", tooTiredToMine(pickaxe.energyPerGo));
    const body: SwingResponse = { roll: d100, d10: null, d6: null, find: finds[0] ?? null, finds, stats: toStats(statColumns(updated), c.get("realMonth")), ...(await progressAfter(c, farmId, "mining", before)), ...(await toolsAfter(c, farmId, pickaxe)), ...stageAfter("mining", updated) };
    return c.json(body);
  });

  return routes;
}
