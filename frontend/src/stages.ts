import { balance } from "@shared/balance";
import type { StageAt, StageView } from "@shared/types";

// Choosing a stage to gather at, docs/ux/action-screens.md ACT-11 and ACT-12. The server checks it.

/** A stage picked with the back and forward buttons: how many come before it, and the season it was picked in. */
export interface StagePick {
  season: number;
  index: number;
}

const { stagesPerWorld, catchesPerStage } = balance.stages;

/** STAGE-4: the season a day falls in, counted from the farm's first. */
export const seasonOf = (dayCount: number): number => Math.floor(dayCount / balance.time.daysPerMonth);

/** How many stages come before this one. */
export const stageIndex = (at: StageAt): number => (at.world - 1) * stagesPerWorld + at.stage - 1;

/** ACT-12: the stage being played: the one picked this season, else the furthest. A cleared one has all its catches. */
export function playedStage(furthest: StageView, pick: StagePick | undefined, season: number): StageView {
  if (!pick || pick.season !== season || pick.index >= stageIndex(furthest)) return furthest;
  return {
    ...furthest,
    world: Math.floor(pick.index / stagesPerWorld) + 1,
    stage: (pick.index % stagesPerWorld) + 1,
    catches: catchesPerStage,
    needed: catchesPerStage,
  };
}
