import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { SKILL_IDS, levelOf, skillGain, skillView } from "../game/skills";
import type { SkillGain, SkillId, SkillsResponse } from "../shared/types";

// Skills, docs/specs/053-skills.md. GET /api/v1/me/skills, and the helpers every action uses to
// read a skill and add its XP inside the action's own D1 batch (so a try counts once, rule 3).

/** A skill's total XP (0 when it has no row yet). */
export async function totalXp(c: Context<AuthEnv>, farmId: string, skill: SkillId): Promise<number> {
  const row = await c.env.DB.prepare("select xp from skills where farm_id = ? and skill = ?").bind(farmId, skill).first<{ xp: number }>();
  return row?.xp ?? 0;
}

/** The skill's level now. */
export const levelNow = async (c: Context<AuthEnv>, farmId: string, skill: SkillId): Promise<number> => levelOf(await totalXp(c, farmId, skill));

/**
 * 1 XP for one try, only if `when` holds (a SQL condition: ?1 is the farm, ?2 the skill, and
 * ?3 onwards are `binds`). Put it in the action's batch next to the statement it depends on.
 */
export function xpStatement(c: Context<AuthEnv>, farmId: string, skill: SkillId, when: string, ...binds: unknown[]) {
  return c.env.DB.prepare(
    `insert into skills (farm_id, skill, xp) select ?1, ?2, 1 where ${when}
     on conflict (farm_id, skill) do update set xp = xp + 1`,
  ).bind(farmId, skill, ...binds);
}

/** The skill after an action, compared with its XP before. */
export async function gainSince(c: Context<AuthEnv>, farmId: string, skill: SkillId, before: number): Promise<SkillGain> {
  return skillGain(skill, before, await totalXp(c, farmId, skill));
}

export function skillRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const rows = await c.env.DB.prepare("select skill, xp from skills where farm_id = ?").bind(c.get("farmId")).all<{ skill: SkillId; xp: number }>();
    const xp = new Map(rows.results.map((r) => [r.skill, r.xp]));
    const body: SkillsResponse = { skills: SKILL_IDS.map((s) => skillView(s, xp.get(s) ?? 0)) };
    return c.json(body);
  });

  return routes;
}
