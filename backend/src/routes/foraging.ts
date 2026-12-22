import { eq } from "drizzle-orm";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { characters } from "../db/schema";
import { dateOf } from "../game/calendar";
import type { RandomInt } from "../game/character";
import { forageOutcome, forageRefusal, rollForage, woodlandOf } from "../game/foraging";
import { rollAmount } from "../game/tools";
import { pickOne } from "../shared/tools";
import { toolInUse, toolsAfter } from "./tools";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { battleCheck, maybeStartBattle } from "./battle";
import { MONTH_NAMES } from "../shared/months";
import type { ForageResponse } from "../shared/types";
import { spendEnergyAndAdd, statColumns } from "./energy-action";
import { progressAfter, totalXp } from "./skills";
import { stageAfter, stagePlayed } from "./stages";
import { levelOf } from "../game/skills";

// Foraging, docs/design/gathering.md. Mounted under /api/v1/me/foraging, behind the session
// check. A copy of mining (routes/mining.ts).

export const tooTiredToForage = (energy: number) => `Too tired to forage. You need ${energy} energy.`;
export const NO_AXE = "You need an axe.";

export function foragingRoutes(randomInt: RandomInt, battleInt: RandomInt = () => 19, now: () => number = Date.now) {
  const routes = new Hono<AuthEnv>();

  routes.post("/forages", async (c) => {
    let input: { woodlandId?: unknown; stage?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const farmId = c.get("farmId");
    const db = getDb(c.env.DB);
    const character = await db.query.characters.findFirst({ where: eq(characters.farmId, farmId) });
    if (!character) return apiError(c, 404, "not_found", "No character yet");
    const woodland = woodlandOf(input.woodlandId);
    if (!woodland) return apiError(c, 404, "not_found", "No such woodland");
    // docs/design/combat.md: no gathering during a battle.
    const blocked = await battleCheck(c, farmId);
    if (blocked) return blocked;
    const held = await toolInUse(c, farmId, "axe"); // GATHER-8
    const axe = held === "none_picked" ? null : held;
    const month = dateOf(character.dayCount).month;
    const refusal = forageRefusal({ woodland, month, axe, energy: character.energy });
    if (refusal === "out_of_season") return apiError(c, 409, refusal, `This woodland is closed until ${MONTH_NAMES[woodland.month]}.`);
    if (held === "none_picked") return apiError(c, 409, "no_tool_picked", pickOne("axe"));
    if (refusal === "no_axe" || !axe) return apiError(c, 409, "no_axe", NO_AXE);
    if (refusal === "too_tired") return apiError(c, 409, "too_tired", tooTiredToForage(axe.energyPerGo));

    const played = await stagePlayed(c, farmId, "foraging", character.dayCount, input.stage); // STAGE-7
    if (played instanceof Response) return played;

    const before = await totalXp(c, farmId, "foraging"); // docs/design/skills.md
    const { d100, d10 } = rollForage(randomInt, c.get("realMonth"), levelOf(before), axe.bonus - played.harder); // STAGE-6
    const amount = () => rollAmount(randomInt, axe); // GATHER-9
    const found = forageOutcome(woodland, d10, c.get("realMonth"), amount);
    // COMBAT-1: only a go that finds nothing can meet a monster (the energy is spent once).
    const started = found ? null : await maybeStartBattle(c, farmId, "foraging", woodland.id, axe, battleInt, now);
    if (started instanceof Response) return started;
    if (started) return c.json({ roll: 0, d10: null, find: null, stats: started.stats, battle: started.battle, ...(await progressAfter(c, farmId, "foraging", before)), ...(await toolsAfter(c, farmId, axe)) } satisfies ForageResponse);

    // Rule 5: the find and the energy are saved together (see energy-action.ts).
    const updated = await spendEnergyAndAdd(c, farmId, axe, found, "foraging", played.counts);
    if (!updated) return apiError(c, 409, "too_tired", tooTiredToForage(axe.energyPerGo));
    const body: ForageResponse = { roll: d100, d10, find: found, stats: toStats(statColumns(updated), c.get("realMonth")), ...(await progressAfter(c, farmId, "foraging", before)), ...(await toolsAfter(c, farmId, axe)), ...stageAfter("foraging", updated) };
    return c.json(body);
  });

  return routes;
}
