import { balance } from "./balance";
import type { StageAt } from "./types";

// Stages as players see them, docs/design/stages.md (STAGE-1, STAGE-9): one count, 01, 02 and on. The API still
// says each as a world and a stage in it, which installed pages know (BE-7).

const { stagesPerWorld } = balance.stages;

/** A stage's number, from 1: world 3, stage 1 is 21. */
export const stageNumber = (at: StageAt): number => (at.world - 1) * stagesPerWorld + at.stage;

/** A number as the API says it. */
export const stageAt = (n: number): StageAt => ({ world: Math.floor((n - 1) / stagesPerWorld) + 1, stage: ((n - 1) % stagesPerWorld) + 1 });

/** "01", "21", "104". */
export const stageName = (n: number): string => String(n).padStart(2, "0");
