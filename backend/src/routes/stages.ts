import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { STAGE_SKILLS, compareStages, mostCatches, stageAtOf, stageGain, stageView } from "../game/stages";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import { bossAt } from "../shared/bosses";
import { stageNumber } from "../shared/stages";
import { harderBy } from "../shared/chance";
import type { StageAt, StageGain, StageSkill, StagesResponse } from "../shared/types";

// Gathering stages, docs/design/stages.md. GET /api/v1/me/stages, and the catch each gather adds in
// its own D1 batch (energy-action.ts).

/** How far a farm is in one activity: its catches, and the stage of the furthest mine boss out of the way (docs/design/mine-bosses.md). */
export async function stageNow(c: Context<AuthEnv>, farmId: string, skill: StageSkill): Promise<{ catches: number; cleared: number }> {
  const row = await c.env.DB.prepare(
    "select (select catches from stages where farm_id = ?1 and skill = ?2) as catches, (select cleared from mine_bosses where farm_id = ?1) as cleared",
  ).bind(farmId, skill).first<{ catches: number | null; cleared: number | null }>();
  return { catches: row?.catches ?? 0, cleared: row?.cleared ?? 0 };
}

/** STAGE-2, STAGE-4: one more catch, never past `most` (STAGE-10), only if `when` holds (?1 the farm, ?2 the skill, then `binds`). `season` is only kept up to date: nothing reads it. */
export const catchStatement = (c: Context<AuthEnv>, farmId: string, skill: StageSkill, most: number | null, when: string, ...binds: unknown[]) =>
  c.env.DB.prepare(
    `insert into stages (farm_id, skill, season, catches)
       select farm_id, ?2, day_count / ${balance.time.daysPerMonth}, 1 from characters where farm_id = ?1 and ${when}
     on conflict (farm_id, skill) do update set catches = catches + 1, season = excluded.season${most === null ? "" : ` where stages.catches < ${most}`}
     returning catches`,
  ).bind(farmId, skill, ...binds);

/** The stage a gather's answer carries: only a find on the furthest stage has one. */
export const stageAfter = (skill: StageSkill, row: Record<string, number>, cleared = 0): { stage?: StageGain } =>
  row.stage_catches === undefined ? {} : { stage: stageGain(skill, row.stage_catches, cleared) };

/**
 * STAGE-6 to STAGE-8: the stage a gather is played at (`asked`, or the furthest when a page sends none):
 * where it is, the points it takes off the chance, and whether a find there is a catch
 * (with the most there can be, STAGE-10; null for no limit). A Response is the refusal.
 */
export async function stagePlayed(c: Context<AuthEnv>, farmId: string, skill: StageSkill, asked: unknown): Promise<{ at: StageAt; harder: number; counts: false | { most: number | null }; cleared: number } | Response> {
  const at = asked === undefined ? undefined : stageAtOf(asked);
  if (at === null) return apiError(c, 400, "bad_request", "Bad request");
  const { catches, cleared } = await stageNow(c, farmId, skill);
  const furthest = stageView(skill, catches, cleared);
  const ahead = at ? compareStages(at, furthest) : 0;
  if (ahead > 0) return apiError(c, 409, "stage_locked", "You haven't reached that stage yet.");
  const { world, stage } = at ?? furthest;
  // BOSS-2: a boss's stage is only the fight. The code is one that installed pages know (BE-7).
  const boss = skill === "mining" ? bossAt(stageNumber({ world, stage })) : null;
  if (boss) return apiError(c, 409, "stage_locked", `Only ${boss.name} is here. Mine on another stage.`);
  return { at: { world, stage }, harder: harderBy({ world, stage }), counts: ahead === 0 && !furthest.bossWaiting && { most: mostCatches(skill, catches, cleared) }, cleared };
}

export function stageRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const rows = await c.env.DB.prepare("select skill, catches from stages where farm_id = ?").bind(c.get("farmId")).all<{ skill: StageSkill; catches: number }>();
    const { cleared } = await stageNow(c, c.get("farmId"), "mining");
    const catches = new Map(rows.results.map((r) => [r.skill, r.catches]));
    const body: StagesResponse = { stages: STAGE_SKILLS.map((s) => stageView(s, catches.get(s) ?? 0, cleared)) };
    return c.json(body);
  });

  return routes;
}
