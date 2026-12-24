import { balance } from "../shared/balance";
import { BOSSES, bossAt } from "../shared/bosses";
import { stageAt, stageNumber } from "../shared/stages";
import type { StageAt, StageGain, StageSkill, StageView } from "../shared/types";

// Gathering stages, docs/design/stages.md. Pure: no I/O.

export const STAGE_SKILLS: readonly StageSkill[] = ["fishing", "mining", "foraging"];

/** STAGE-10: whether a stage has a boss in the way. `cleared` is the stage of the furthest one that isn't any more. */
const blocks = (skill: StageSkill, stage: number, cleared: number) => skill === "mining" && stage > cleared && bossAt(stage) !== null;

/** STAGE-1, STAGE-2, STAGE-10: where this many catches have put you. */
export function stageView(skill: StageSkill, catches: number, cleared = 0): StageView {
  const { catchesPerStage } = balance.stages;
  const done = catches / catchesPerStage;
  if (blocks(skill, done, cleared)) return { skill, ...stageAt(done), catches: catchesPerStage, needed: catchesPerStage, bossWaiting: true };
  return { skill, ...stageAt(Math.floor(catches / catchesPerStage) + 1), catches: catches % catchesPerStage, needed: catchesPerStage };
}

/** The stage after a catch, and whether that catch cleared one. */
export function stageGain(skill: StageSkill, catches: number, cleared = 0): StageGain {
  const view = stageView(skill, catches, cleared);
  return { ...view, movedUp: catches > 0 && view.catches === 0 };
}

/** STAGE-10: the most catches there can be until the next boss is beaten; null when none is ahead. */
export function mostCatches(skill: StageSkill, catches: number, cleared: number): number | null {
  const { catchesPerStage } = balance.stages;
  const next = BOSSES.map((b) => balance.bosses[b.id].stage).find((stage) => blocks(skill, stage, cleared) && stage * catchesPerStage >= catches);
  return next === undefined ? null : next * catchesPerStage;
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
