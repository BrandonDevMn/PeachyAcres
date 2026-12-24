import { balance } from "@shared/balance";
import { stageAt, stageNumber } from "@shared/stages";
import type { StageView } from "@shared/types";

// Choosing a stage to gather at, docs/ux/action-screens.md ACT-11 and ACT-12. The server checks it.

const { catchesPerStage } = balance.stages;

/** ACT-12: the stage being played: the number picked with back and forward, else the furthest. A cleared one has all its catches. */
export function playedStage(furthest: StageView, pick: number | undefined): StageView {
  if (!pick || pick >= stageNumber(furthest)) return furthest;
  const { bossWaiting: _bossWaiting, ...view } = furthest;
  return { ...view, ...stageAt(pick), catches: catchesPerStage, needed: catchesPerStage };
}
