import { balance } from "./balance";
import type { ItemId } from "./items";
import { stageNumber } from "./stages";
import type { DiceSkill, RealMonth, StageAt, StageSkill } from "./types";

// The chance of a find, docs/design/skills.md (SKILL-4) and stages.md (STAGE-6), and what a hit brings,
// gathering.md (GATHER-5). Both sides use it: the server to roll, the page to show it.

/** SKILL-4: base + level plus any points (a tool's, a blessing's, less a stage's), within the limits. */
export const chanceOf = (level: number, points = 0): number =>
  Math.max(balance.stages.lowestChance, Math.min(balance.skills.maxChance, balance.skills.baseChance + level + points));

/** STAGE-6: points a stage takes off, a whole one at a time: none at 01 and 02, 1 at 03, 2 at 04 and 05, 3 at 06. */
export const harderBy = (at: StageAt): number => Math.floor(((stageNumber(at) - 1) * balance.stages.harderBy) / balance.stages.harderEvery);

const FIND_MONTH: Record<StageSkill, RealMonth> = { fishing: 3, foraging: 4, mining: 5 };
/** TIME-8: the points a month's blessing adds to a gather's chance. */
export const findBonus = (gather: StageSkill, m: RealMonth): number => (FIND_MONTH[gather] === m ? balance.blessings.findBonus : 0);

/** TIME-8: December adds its points to the Ranching chance (milk, eggs, dog adventures). */
export const ranchingBonus = (m: RealMonth): number => (m === 12 ? balance.blessings.decemberRanchingBonus : 0);

/** One thing a hit can bring, at the stage being played. */
export interface Find {
  itemId: ItemId;
  /** The number of the stage it opens at. */
  from: number;
  /** GATHER-10: whether it's rolled at the stage being played. */
  open: boolean;
  /** Its chance on a hit, out of 100. */
  percent: number;
}

/** GATHER-5, GATHER-10: an activity's finds in order, the main item first, at a stage. */
export const findsAt = (gather: DiceSkill, at: StageAt): Find[] =>
  balance.gathering.finds[gather].map(({ find, from, percent }) => ({ itemId: find, from, open: stageNumber(at) >= from, percent }));
