import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { STAGE_SKILLS, compareStages, seasonOf, stageAtOf, stageGain, stageView } from "../game/stages";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import { harderBy } from "../shared/chance";
import type { StageAt, StageGain, StageSkill, StagesResponse } from "../shared/types";

// Gathering stages, docs/design/stages.md. GET /api/v1/me/stages, and the catch each gather adds in
// its own D1 batch (energy-action.ts).

/** STAGE-2, STAGE-4: one more catch, only if `when` holds (?1 the farm, ?2 the skill, then `binds`); a new season starts again at 1. */
export const catchStatement = (c: Context<AuthEnv>, farmId: string, skill: StageSkill, when: string, ...binds: unknown[]) =>
  c.env.DB.prepare(
    `insert into stages (farm_id, skill, season, catches)
       select farm_id, ?2, day_count / ${balance.time.daysPerMonth}, 1 from characters where farm_id = ?1 and ${when}
     on conflict (farm_id, skill) do update set
       catches = case when season = excluded.season then catches + 1 else 1 end, season = excluded.season
     returning catches`,
  ).bind(farmId, skill, ...binds);

/** The stage a gather's answer carries: only a find on the furthest stage has one. */
export const stageAfter = (skill: StageSkill, row: Record<string, number>): { stage?: StageGain } =>
  row.stage_catches === undefined ? {} : { stage: stageGain(skill, row.stage_catches) };

/**
 * STAGE-6 to STAGE-8: the stage a gather is played at (`asked`, or the furthest when a page sends none):
 * where it is, the points it takes off the chance, and whether a find there is a catch. A Response is the refusal.
 */
export async function stagePlayed(c: Context<AuthEnv>, farmId: string, skill: StageSkill, dayCount: number, asked: unknown): Promise<{ at: StageAt; harder: number; counts: boolean } | Response> {
  const at = asked === undefined ? undefined : stageAtOf(asked);
  if (at === null) return apiError(c, 400, "bad_request", "Bad request");
  const row = await c.env.DB.prepare("select catches from stages where farm_id = ? and skill = ? and season = ?").bind(farmId, skill, seasonOf(dayCount)).first<{ catches: number }>();
  const furthest = stageView(skill, row?.catches ?? 0);
  const ahead = at ? compareStages(at, furthest) : 0;
  if (ahead > 0) return apiError(c, 409, "stage_locked", "You haven't reached that stage yet.");
  const { world, stage } = at ?? furthest;
  return { at: { world, stage }, harder: harderBy({ world, stage }), counts: ahead === 0 };
}

export function stageRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const farmId = c.get("farmId");
    const [character, rows] = await Promise.all([
      c.env.DB.prepare("select day_count from characters where farm_id = ?").bind(farmId).first<{ day_count: number }>(),
      c.env.DB.prepare("select skill, season, catches from stages where farm_id = ?").bind(farmId).all<{ skill: StageSkill; season: number; catches: number }>(),
    ]);
    const season = seasonOf(character?.day_count ?? 0);
    const catches = new Map(rows.results.filter((r) => r.season === season).map((r) => [r.skill, r.catches]));
    const body: StagesResponse = { stages: STAGE_SKILLS.map((s) => stageView(s, catches.get(s) ?? 0)) };
    return c.json(body);
  });

  return routes;
}
