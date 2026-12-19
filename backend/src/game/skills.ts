import type { SkillGain, SkillId, SkillView } from "../shared/types";
import { SKILL_IDS } from "../shared/types";

// Skills, docs/specs/053-skills.md. Pure: no I/O. Every number here is the user's (2026-12-19).

export { SKILL_IDS };

/** Rule 5: the chance before levels: 49%, so level 1 is 50% (today's odds). */
export const BASE_CHANCE = 49;
/** Rule 3: XP per try. */
export const XP_PER_TRY = 1;

/** Rule 4: total XP at which a level starts. Level L to L + 1 takes L × 10, so level L starts at 5L(L - 1). */
export const xpForLevel = (level: number): number => 5 * level * (level - 1);

/** Rule 4: the level for a total XP (no top level). */
export function levelOf(xp: number): number {
  // Solving 5L(L - 1) <= xp: at a level's first XP, 25 + 20 × xp is exactly (10L - 5)², so the
  // square root is exact and floor() lands on the level.
  return Math.max(1, Math.floor((5 + Math.sqrt(25 + 20 * Math.max(0, xp))) / 10));
}

/** Rule 5: the success chance in percent, 49 + level plus any blessing, at most 100. */
export const chanceOf = (level: number, bonus = 0): number => Math.min(100, BASE_CHANCE + level + bonus);

/** The lowest d100 roll that succeeds at that chance (51 at level 1, 41 with a blessing's +10). */
export const successFrom = (level: number, bonus = 0): number => 101 - chanceOf(level, bonus);

/** A skill as the player sees it. */
export function skillView(skill: SkillId, totalXp: number): SkillView {
  const level = levelOf(totalXp);
  return { skill, level, xp: totalXp - xpForLevel(level), xpToNext: level * 10, chance: chanceOf(level) };
}

/** A skill after an action, and whether the action took it up a level. */
export function skillGain(skill: SkillId, before: number, after: number): SkillGain {
  return { ...skillView(skill, after), leveledUp: levelOf(after) > levelOf(before) };
}

export const isSkillId = (s: unknown): s is SkillId => (SKILL_IDS as readonly unknown[]).includes(s);
