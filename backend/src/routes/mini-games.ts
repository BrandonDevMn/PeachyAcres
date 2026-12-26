import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { getDb } from "../db/client";
import { characters } from "../db/schema";
import { dateOf } from "../game/calendar";
import type { RandomInt } from "../game/character";
import { rollCast } from "../game/fishing";
import { rollGo } from "../game/gather";
import { type RolledFind, earned, goesKept, isFishFind, toldAtStart, together } from "../game/mini-games";
import { levelOf, xpOf } from "../game/skills";
import { STAGE_SKILLS, stageGain } from "../game/stages";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import { goesFor } from "../shared/mini-games";
import { stageNumber } from "../shared/stages";
import type { GatherTool } from "../shared/tools";
import type { ErrorCode, MiniFinishResponse, MiniStartResponse, StageSkill } from "../shared/types";
import { battleCheck } from "./battle";
import { statColumns } from "./energy-action";
import { NO_POLE_MESSAGE, tooTiredToFish } from "./fishing";
import { NO_AXE, tooTiredToForage } from "./foraging";
import { NO_PICKAXE, tooTiredToMine } from "./mining";
import { progressAfter, totalXp, xpStatement } from "./skills";
import { stageNow, stagePlayed } from "./stages";
import { breakIfSpent, needTool, toolsAfter, wearFirstBy, worn } from "./tools";

// Mini games, docs/design/mini-games.md. Mounted at /api/v1/me/mini-games. A round is one call to start, which pays and rolls, and one
// to finish, which gives what was earned.

const ASKS: Record<StageSkill, { tool: GatherTool; code: ErrorCode; none: string; tired: (energy: number) => string }> = {
  fishing: { tool: "fishing-pole", code: "no_fishing_pole", none: NO_POLE_MESSAGE, tired: tooTiredToFish },
  mining: { tool: "pickaxe", code: "no_pickaxe", none: NO_PICKAXE, tired: tooTiredToMine },
  foraging: { tool: "axe", code: "no_axe", none: NO_AXE, tired: tooTiredToForage },
};
const PER_STAGE = balance.stages.catchesPerStage;
const OVER = "This round is over.";

interface RoundRow {
  skill: StageSkill;
  /** The number of the stage it's played at; 0 for fishing. */
  stage: number;
  finds: string;
}

export function miniGameRoutes(now: () => number, randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  routes.post("/", async (c) => {
    const input = await c.req.json<{ skill?: unknown; stage?: unknown } | null>().catch(() => null);
    const skill = STAGE_SKILLS.find((s) => s === input?.skill);
    if (!skill) return apiError(c, 400, "bad_request", "Bad request");
    const farmId = c.get("farmId");
    const character = await getDb(c.env.DB).query.characters.findFirst({ where: eq(characters.farmId, farmId) });
    if (!character) return apiError(c, 404, "not_found", "No character yet");
    // The same checks as a go, in the same order (GATHER-2).
    const blocked = await battleCheck(c, farmId);
    if (blocked) return blocked;
    const asks = ASKS[skill];
    const held = await needTool(c, farmId, asks.tool, asks.code, asks.none);
    if (held instanceof Response) return held;
    const goes = goesFor(character.energy, held.energyPerGo, Math.ceil(held.usesLeft / held.wear));
    if (goes === 0) return apiError(c, 409, "too_tired", asks.tired(held.energyPerGo));
    const played = skill === "fishing" ? null : await stagePlayed(c, farmId, skill, input?.stage);
    if (played instanceof Response) return played;

    const before = await totalXp(c, farmId, skill);
    const level = levelOf(before);
    const month = c.get("realMonth");
    const finds: RolledFind[] = [];
    for (let go = 0; go < goes; go++) {
      if (skill === "fishing" || !played) {
        const { caught } = rollCast(randomInt, { month, season: dateOf(character.dayCount).month, level, pole: held });
        if (caught) finds.push({ go, itemId: caught.fish, rarity: caught.rarity });
      } else {
        const found = rollGo(randomInt, { gather: skill, at: played.at, harder: played.harder, month, level, tool: held }).finds;
        finds.push(...found.map(({ itemId }) => ({ go, itemId })));
      }
    }

    // MINI-3: the energy, the wear, the XP and the round together, or none of it (as energy-action.ts).
    const cost = goes * held.energyPerGo;
    const mark = randomToken();
    const roundId = crypto.randomUUID();
    const results = await c.env.DB.batch<Record<string, number>>([
      wearFirstBy(c, farmId, held, goes, mark, "exists (select 1 from characters where farm_id = ?1 and energy >= ?3)", cost),
      xpStatement(c, farmId, skill, goes * xpOf(held), worn(held, "?3"), mark),
      c.env.DB.prepare(
        `insert into mini_rounds (farm_id, id, skill, stage, finds, started_at) select ?1, ?3, ?4, ?5, ?6, ?7 where ${worn(held, "?2")}
         on conflict (farm_id) do update set id = excluded.id, skill = excluded.skill, stage = excluded.stage, finds = excluded.finds, started_at = excluded.started_at`,
      ).bind(farmId, mark, roundId, skill, played ? stageNumber(played.at) : 0, JSON.stringify(finds), now()),
      c.env.DB.prepare(`update characters set energy = energy - ?3 where farm_id = ?1 and ${worn(held, "?2")} returning *`).bind(farmId, mark, cost),
      ...breakIfSpent(c, farmId, held),
    ]);
    const row = results[3]!.results[0];
    // Another action took the last energy between the check and now.
    if (!row) return apiError(c, 409, "too_tired", asks.tired(held.energyPerGo));
    const body: MiniStartResponse = { roundId, goes, finds: toldAtStart(finds), stats: toStats(statColumns(row), month), ...(await progressAfter(c, farmId, skill, before)), ...(await toolsAfter(c, farmId, held)) };
    return c.json(body, 201);
  });

  // MINI-5: the phone says which finds were earned. The server believes it, but gives only its own rolls, once.
  routes.post("/finishes", async (c) => {
    const input = await c.req.json<{ roundId?: unknown; kept?: unknown } | null>().catch(() => null);
    const roundId = input?.roundId;
    if (typeof roundId !== "string") return apiError(c, 400, "bad_request", "Bad request");
    const farmId = c.get("farmId");
    const round = await c.env.DB.prepare("select skill, stage, finds from mini_rounds where farm_id = ? and id = ?").bind(farmId, roundId).first<RoundRow>();
    if (!round) return apiError(c, 409, "game_over", OVER);
    const kept = earned(JSON.parse(round.finds) as RolledFind[], input?.kept);
    if (!kept) return apiError(c, 400, "bad_request", "Bad request");
    const items = together(kept);
    const fish = kept.filter(isFishFind);
    const { skill, stage } = round;

    // The round's own row goes last, and everything before it needs it there: so two at once pay once.
    const open = "exists (select 1 from mini_rounds where farm_id = ?1 and id = ?2)";
    const statements = [
      // FISH-10: the fish they'd had before, read just before these are written.
      c.env.DB.prepare("select item_id from fish_catches where farm_id = ?").bind(farmId),
      ...items.map((i) =>
        c.env.DB.prepare(
          `insert into inventory (farm_id, item_id, quantity) select ?1, ?3, ?4 where ${open}
           on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
        ).bind(farmId, roundId, i.itemId, i.quantity),
      ),
      ...(fish.length ? items : []).map((i) =>
        c.env.DB.prepare(
          `insert into fish_catches (farm_id, item_id, caught) select ?1, ?3, ?4 where ${open}
           on conflict (farm_id, item_id) do update set caught = caught + excluded.caught`,
        ).bind(farmId, roundId, i.itemId, i.quantity),
      ),
    ];
    // MINI-6, STAGE-2: a go that kept something is a catch, only while its stage is the one being cleared, and never past it (so never past a boss, STAGE-10).
    const catchAt = stage > 0 && kept.length ? statements.length : null;
    if (catchAt !== null) {
      statements.push(
        c.env.DB.prepare(
          `insert into stages (farm_id, skill, season, catches)
             select farm_id, ?3, day_count / ${balance.time.daysPerMonth}, ?4 from characters where farm_id = ?1 and ${open}
           on conflict (farm_id, skill) do update set catches = min(stages.catches + excluded.catches, ?6), season = excluded.season
             where stages.catches >= ?5 and stages.catches < ?6
           returning catches`,
        ).bind(farmId, roundId, skill, goesKept(kept), (stage - 1) * PER_STAGE, stage * PER_STAGE),
      );
    }
    const results = await c.env.DB.batch<{ item_id?: string; catches?: number }>([...statements, c.env.DB.prepare("delete from mini_rounds where farm_id = ?1 and id = ?2").bind(farmId, roundId)]);
    if (!results.at(-1)!.meta.changes) return apiError(c, 409, "game_over", OVER);

    const had = new Set(results[0]!.results.map((r) => r.item_id));
    const caught = fish.map(({ itemId, rarity }) => {
      const first = !had.has(itemId);
      had.add(itemId);
      return { itemId, rarity, ...(first && { first: true as const }) };
    });
    const catches = catchAt === null ? undefined : results[catchAt]!.results[0]?.catches;
    const body: MiniFinishResponse = {
      finds: items,
      ...(skill === "fishing" && { caught }),
      ...(catches !== undefined && { stage: stageGain(skill, catches, (await stageNow(c, farmId, skill)).cleared) }),
    };
    return c.json(body);
  });

  return routes;
}
