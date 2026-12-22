import { balance } from "./balance";

// The chance of a find, docs/design/skills.md (SKILL-4) and stages.md (STAGE-6). Both sides use it: the
// server to roll, the page to show it.

/** SKILL-4: base + level plus any points (a tool's, a blessing's, less a stage's), within the limits. */
export const chanceOf = (level: number, points = 0): number =>
  Math.max(balance.stages.lowestChance, Math.min(balance.skills.maxChance, balance.skills.baseChance + level + points));

/** STAGE-6: points a stage takes off, for every one cleared before it this season. */
export const harderBy = (at: { world: number; stage: number }): number =>
  ((at.world - 1) * balance.stages.stagesPerWorld + at.stage - 1) * balance.stages.harderPerStage;
