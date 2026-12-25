import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { ENERGY_PER_LEVEL, HEALTH_PER_LEVEL, SKILL_IDS, OLD_XP_TIMES, characterLevelOf, levelOf, levelSum, skillGain, skillView } from "../game/skills";
import type { CharacterLevelGain, SkillGain, SkillId, SkillsResponse } from "../shared/types";
import { toStats } from "../game/stats";
import { statColumns } from "./energy-action";

// Skills, docs/design/skills.md. GET /api/v1/me/skills, and the helpers every action uses to
// read a skill and add its XP inside the action's own D1 batch (so a try counts once, rule 3).

/** SKILL-19: a row's total XP: `xp` from before it grew, and `gained` since. */
const TOTAL = `xp * ${OLD_XP_TIMES} + gained as xp`;

/** A skill's total XP (0 when it has no row yet). */
export async function totalXp(c: Context<AuthEnv>, farmId: string, skill: SkillId): Promise<number> {
  const row = await c.env.DB.prepare(`select ${TOTAL} from skills where farm_id = ? and skill = ?`).bind(farmId, skill).first<{ xp: number }>();
  return row?.xp ?? 0;
}

/** The skill's level now. */
export const levelNow = async (c: Context<AuthEnv>, farmId: string, skill: SkillId): Promise<number> => levelOf(await totalXp(c, farmId, skill));

/**
 * `xp` for what an action did (game/skills.ts xpOf), only if `when` holds (a SQL condition: ?1 is the farm, ?2 the skill, and
 * ?3 onwards are `binds`). Put it in the action's batch next to the statement it depends on.
 */
export const xpStatement = (c: Context<AuthEnv>, farmId: string, skill: SkillId, xp: number, when: string, ...binds: unknown[]) =>
  c.env.DB.prepare(
    `insert into skills (farm_id, skill, gained) select ?1, ?2, ${xp} where ${when}
     on conflict (farm_id, skill) do update set gained = gained + ${xp}`,
  ).bind(farmId, skill, ...binds);

/** Every skill's total XP (missing skills are left out: level 1). */
export async function skillXps(c: Context<AuthEnv>, farmId: string): Promise<Partial<Record<SkillId, number>>> {
  const rows = await c.env.DB.prepare(`select skill, ${TOTAL} from skills where farm_id = ?`).bind(farmId).all<{ skill: SkillId; xp: number }>();
  return Object.fromEntries(rows.results.map((r) => [r.skill, r.xp]));
}

/**
 * docs/design/player.md: bring the character level up to what the skills add up to. Raising the level and the
 * maximums is one write, only from the level read, so two actions at once level up once.
 */
export async function applyCharacterLevel(c: Context<AuthEnv>, farmId: string): Promise<CharacterLevelGain> {
  const row = await c.env.DB.prepare("select level from characters where farm_id = ?").bind(farmId).first<{ level: number }>();
  const now = row?.level ?? 1;
  const target = characterLevelOf(levelSum(await skillXps(c, farmId)));
  if (target <= now) return { level: now, leveledUp: false };
  const up = target - now;
  const done = await c.env.DB.prepare(
    "update characters set level = ?1, energy_max = energy_max + ?2, health_max = health_max + ?3 where farm_id = ?4 and level = ?5",
  )
    .bind(target, up * ENERGY_PER_LEVEL, up * HEALTH_PER_LEVEL, farmId, now)
    .run();
  return { level: target, leveledUp: done.meta.changes > 0 };
}

/**
 * After an action: its skill (docs/design/skills.md) and the character level (docs/design/player.md). After a level-up the
 * stats too, so the answer shows the new maximums (spread it after the action's own stats).
 */
export async function progressAfter(c: Context<AuthEnv>, farmId: string, skill: SkillId, before: number) {
  const skillNow = await gainSince(c, farmId, skill, before);
  const characterLevel = await applyCharacterLevel(c, farmId);
  if (!characterLevel.leveledUp) return { skill: skillNow, characterLevel };
  const row = await c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
  return { skill: skillNow, characterLevel, stats: toStats(statColumns(row!), c.get("realMonth")) };
}

/** The skill after an action, compared with its XP before. */
export async function gainSince(c: Context<AuthEnv>, farmId: string, skill: SkillId, before: number): Promise<SkillGain> {
  return skillGain(skill, before, await totalXp(c, farmId, skill));
}

export function skillRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const rows = await c.env.DB.prepare(`select skill, ${TOTAL} from skills where farm_id = ?`).bind(c.get("farmId")).all<{ skill: SkillId; xp: number }>();
    const xp = new Map(rows.results.map((r) => [r.skill, r.xp]));
    const body: SkillsResponse = { skills: SKILL_IDS.map((s) => skillView(s, xp.get(s) ?? 0)), month: c.get("realMonth") };
    return c.json(body);
  });

  return routes;
}
