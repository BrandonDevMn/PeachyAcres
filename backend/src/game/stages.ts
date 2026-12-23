import { balance } from "../shared/balance";
import { stageAt, stageNumber } from "../shared/stages";
import type { StageAt, StageGain, StageSkill, StageView } from "../shared/types";

// Gathering stages, docs/design/stages.md. Pure: no I/O.

export const STAGE_SKILLS: readonly StageSkill[] = ["fishing", "mining", "foraging"];

/** STAGE-1, STAGE-2: where this many catches have put you. */
export function stageView(skill: StageSkill, catches: number): StageView {
  const { catchesPerStage } = balance.stages;
  return { skill, ...stageAt(Math.floor(catches / catchesPerStage) + 1), catches: catches % catchesPerStage, needed: catchesPerStage };
}

/** The stage after a catch, and whether that catch cleared one. */
export const stageGain = (skill: StageSkill, catches: number): StageGain => ({ ...stageView(skill, catches), movedUp: catches > 0 && catches % balance.stages.catchesPerStage === 0 });

/** STAGE-7: a stage as a page may send it, or null when it isn't one. */
export function stageAtOf(value: unknown): StageAt | null {
  const { world, stage } = (value ?? {}) as { world?: unknown; stage?: unknown };
  if (!Number.isSafeInteger(world) || !Number.isSafeInteger(stage)) return null;
  const at = { world: world as number, stage: stage as number };
  return at.world >= 1 && at.stage >= 1 && at.stage <= balance.stages.stagesPerWorld ? at : null;
}

/** Whether `a` comes before (below 0), is (0) or comes after (above 0) `b`. */
export const compareStages = (a: StageAt, b: StageAt): number => stageNumber(a) - stageNumber(b);
