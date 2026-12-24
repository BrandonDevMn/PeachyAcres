import { balance } from "../shared/balance";
import { BOSSES } from "../shared/bosses";
import { stageAt, stageNumber } from "../shared/stages";
import type { StageAt, StageGain, StageSkill, StageView } from "../shared/types";

// Gathering stages, docs/design/stages.md. Pure: no I/O.

const BOSS_STAGES = BOSSES.map((b) => balance.bosses[b.id].stage);

export const STAGE_SKILLS: readonly StageSkill[] = ["fishing", "mining", "foraging"];

/**
 * STAGE-10: the mine's boss in the way, or none. Its stage is only the fight, so it's there from the last find of the stage
 * before. `cleared` is the stage of the furthest one out of the way; whoever has more catches than a boss's stage is past it.
 */
function bossInTheWay(skill: StageSkill, catches: number, cleared: number): number | undefined {
  const { catchesPerStage } = balance.stages;
  if (skill !== "mining") return undefined;
  return BOSS_STAGES.find((stage) => stage > cleared && catches >= (stage - 1) * catchesPerStage && catches <= stage * catchesPerStage);
}

/** STAGE-1, STAGE-2, STAGE-10: where this many catches have put you. */
export function stageView(skill: StageSkill, catches: number, cleared = 0): StageView {
  const { catchesPerStage } = balance.stages;
  const boss = bossInTheWay(skill, catches, cleared);
  // All its catches, for pages from when a boss's stage had finds of its own (BE-7).
  if (boss !== undefined) return { skill, ...stageAt(boss), catches: catchesPerStage, needed: catchesPerStage, bossWaiting: true };
  return { skill, ...stageAt(Math.floor(catches / catchesPerStage) + 1), catches: catches % catchesPerStage, needed: catchesPerStage };
}

/** The stage after a catch, and whether that catch cleared one. */
export const stageGain = (skill: StageSkill, catches: number, cleared = 0): StageGain => ({ ...stageView(skill, catches, cleared), movedUp: catches > 0 && catches % balance.stages.catchesPerStage === 0 });

/** STAGE-10: the most catches there can be until the next boss is beaten; null when none is ahead. */
export function mostCatches(skill: StageSkill, catches: number, cleared: number): number | null {
  const before = skill === "mining" && BOSS_STAGES.filter((stage) => stage > cleared).map((stage) => (stage - 1) * balance.stages.catchesPerStage).find((most) => most >= catches);
  return before || null;
}

/** STAGE-7: a stage as a page may send it, or null when it isn't one. */
export function stageAtOf(value: unknown): StageAt | null {
  const { world, stage } = (value ?? {}) as { world?: unknown; stage?: unknown };
  if (!Number.isSafeInteger(world) || !Number.isSafeInteger(stage)) return null;
  const at = { world: world as number, stage: stage as number };
  return at.world >= 1 && at.stage >= 1 && at.stage <= balance.stages.stagesPerWorld ? at : null;
}

/** Whether `a` comes before (below 0), is (0) or comes after (above 0) `b`. */
export const compareStages = (a: StageAt, b: StageAt): number => stageNumber(a) - stageNumber(b);
