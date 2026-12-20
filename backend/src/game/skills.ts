import type { SkillGain, SkillId, SkillView } from "../shared/types";
import { SKILL_IDS } from "../shared/types";
import { balance } from "../shared/balance";

// Skills, docs/design/skills.md. Pure: no I/O. The numbers are balance.skills.

export { SKILL_IDS };

/** SKILL-4: the chance before levels, so level 1 is this + 1. */
export const BASE_CHANCE = balance.skills.baseChance;
/** SKILL-2: XP per try. */
export const XP_PER_TRY = balance.skills.xpPerTry;
const STEP = balance.skills.xpPerLevel;

/** SKILL-3: total XP at which a level starts. Level L to L + 1 takes L × STEP, so level L starts at STEP/2 × L(L - 1). */
export const xpForLevel = (level: number): number => (STEP / 2) * level * (level - 1);

/** SKILL-3: the level for a total XP (no top level). */
export function levelOf(xp: number): number {
  // Solving STEP/2 × L(L - 1) <= xp for L. With STEP 10: at a level's first XP, 25 + 20 × xp is
  // exactly (10L - 5)², so the square root is exact and floor() lands on the level.
  const half = STEP / 2;
  return Math.max(1, Math.floor((half + Math.sqrt(half * half + 2 * STEP * Math.max(0, xp))) / STEP));
}

/** SKILL-4: the success chance in percent, base + level plus any blessing, at most the maximum. */
export const chanceOf = (level: number, bonus = 0): number => Math.min(balance.skills.maxChance, BASE_CHANCE + level + bonus);

/** The lowest d100 roll that succeeds at that chance (51 at level 1, 41 with a blessing's +10). */
export const successFrom = (level: number, bonus = 0): number => 101 - chanceOf(level, bonus);

/** A skill as the player sees it. */
export function skillView(skill: SkillId, totalXp: number): SkillView {
  const level = levelOf(totalXp);
  return { skill, level, xp: totalXp - xpForLevel(level), xpToNext: level * STEP, chance: chanceOf(level) };
}

/** A skill after an action, and whether the action took it up a level. */
export function skillGain(skill: SkillId, before: number, after: number): SkillGain {
  return { ...skillView(skill, after), leveledUp: levelOf(after) > levelOf(before) };
}

export const isSkillId = (s: unknown): s is SkillId => (SKILL_IDS as readonly unknown[]).includes(s);

// Character level, docs/design/player.md (PLAYER-12 to PLAYER-15).

/** PLAYER-13: what each character level above 1 adds. */
export const ENERGY_PER_LEVEL = balance.player.energyPerLevel;
export const HEALTH_PER_LEVEL = balance.player.healthPerLevel;

const PER_LEVEL = balance.player.skillLevelsPerCharacterLevel;

/** PLAYER-12: the character level for a sum of skill levels (6 at the start: level 1). */
export const characterLevelOf = (sum: number): number => Math.floor(sum / PER_LEVEL) + 1;

/** The sum of the six skill levels, from each skill's total XP (a missing skill is level 1). */
export const levelSum = (xp: Partial<Record<SkillId, number>>): number => SKILL_IDS.reduce((n, s) => n + levelOf(xp[s] ?? 0), 0);

/** The sum now and the sum the next character level needs. */
export const levelProgress = (sum: number): { sum: number; next: number } => ({ sum, next: characterLevelOf(sum) * PER_LEVEL });
