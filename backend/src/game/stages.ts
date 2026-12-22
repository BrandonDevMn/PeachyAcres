import { balance } from "../shared/balance";
import type { StageGain, StageSkill, StageView } from "../shared/types";

// Gathering stages, docs/design/stages.md. Pure: no I/O.

export const STAGE_SKILLS: readonly StageSkill[] = ["fishing", "mining", "foraging"];

/** STAGE-4: which season a day falls in, counted from the farm's first; it never repeats. */
export const seasonOf = (dayCount: number): number => Math.floor(Math.max(0, dayCount) / balance.time.daysPerMonth);

/** STAGE-1, STAGE-2: where this many catches this season put you. */
export function stageView(skill: StageSkill, catches: number): StageView {
  const { catchesPerStage, stagesPerWorld } = balance.stages;
  const cleared = Math.floor(catches / catchesPerStage);
  return {
    skill,
    world: Math.floor(cleared / stagesPerWorld) + 1,
    stage: (cleared % stagesPerWorld) + 1,
    catches: catches % catchesPerStage,
    needed: catchesPerStage,
  };
}

/** The stage after a catch, and whether that catch cleared one. */
export const stageGain = (skill: StageSkill, catches: number): StageGain => ({ ...stageView(skill, catches), movedUp: catches > 0 && catches % balance.stages.catchesPerStage === 0 });
