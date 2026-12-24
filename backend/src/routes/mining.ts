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
import { stageAfter, stageNow, stagePlayed } from "./stages";
import { readyToFight, startFight } from "./fights";
import { stageView } from "../game/stages";
import { balance } from "../shared/balance";
import { bossOf } from "../shared/bosses";
import { stageNumber } from "../shared/stages";
import { TUNNEL } from "../shared/tunnels";
import { levelOf } from "../game/skills";

// Mining, docs/design/gathering.md. Mounted under /api/v1/me/mining, behind the session check.

export const tooTiredToMine = (energy: number) => `Too tired to mine. You need ${energy} energy.`;
export const NO_PICKAXE = "You need a pickaxe.";

export function miningRoutes(randomInt: RandomInt, now: () => number, battleInt: RandomInt) {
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
    const body: SwingResponse = { roll: d100, d10: null, d6: null, find: finds[0] ?? null, finds, stats: toStats(statColumns(updated), c.get("realMonth")), ...(await progressAfter(c, farmId, "mining", before)), ...(await toolsAfter(c, farmId, pickaxe)), ...stageAfter("mining", updated, played.cleared) };
    return c.json(body);
  });

  // docs/design/mine-bosses.md, BOSS-4: a fight with the boss of a stage whose finds are all made.
  routes.post("/bosses/fights", async (c) => {
    const input = (await c.req.json().catch(() => null)) as { boss?: unknown } | null;
    if (!input || typeof input !== "object") return apiError(c, 400, "bad_request", "Bad request");
    const farmId = c.get("farmId");
    const boss = bossOf(input.boss);
    if (!boss) return apiError(c, 404, "not_found", "No such boss");
    const ready = await readyToFight(c, farmId);
    if (ready instanceof Response) return ready;
    const { stage, health } = balance.bosses[boss.id];
    const { catches, cleared } = await stageNow(c, farmId, "mining");
    const furthest = stageView("mining", catches, cleared);
    if (stage > stageNumber(furthest)) return apiError(c, 409, "stage_locked", "You haven't reached that stage yet.");
    if (stage === stageNumber(furthest) && !furthest.bossWaiting) return apiError(c, 409, "boss_not_ready", `${boss.name} shows up after ${furthest.needed} finds here.`);
    return startFight(c, now, battleInt, ready, { enemy: () => boss.id, placeId: TUNNEL.id, level: null, health, verb: "fight" });
  });

  return routes;
}
