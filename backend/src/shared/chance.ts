import { balance } from "./balance";
import type { ItemId } from "./items";
import type { RealMonth, StageAt, StageSkill } from "./types";

// The chance of a find, docs/design/skills.md (SKILL-4) and stages.md (STAGE-6), and what a hit brings,
// gathering.md (GATHER-5). Both sides use it: the server to roll, the page to show it.

/** SKILL-4: base + level plus any points (a tool's, a blessing's, less a stage's), within the limits. */
export const chanceOf = (level: number, points = 0): number =>
  Math.max(balance.stages.lowestChance, Math.min(balance.skills.maxChance, balance.skills.baseChance + level + points));

/** How many stages come before this one. */
const stagesBefore = (at: StageAt): number => (at.world - 1) * balance.stages.stagesPerWorld + at.stage - 1;

/** STAGE-6: points a stage takes off, for every one cleared before it this season. */
export const harderBy = (at: StageAt): number => stagesBefore(at) * balance.stages.harderPerStage;

const FIND_MONTH: Record<StageSkill, RealMonth> = { fishing: 3, foraging: 4, mining: 5 };
/** TIME-8: the points a month's blessing adds to a gather's chance. */
export const findBonus = (gather: StageSkill, m: RealMonth): number => (FIND_MONTH[gather] === m ? balance.blessings.findBonus : 0);

const SEASONAL_MONTH: Record<StageSkill, RealMonth> = { fishing: 6, mining: 7, foraging: 8 };

/** One resource die as it is for a player now. */
export interface FindDie {
  itemId: ItemId;
  /** The stage it opens at. */
  from: StageAt;
  /** GATHER-10: whether it's rolled at the stage being played. */
  open: boolean;
  sides: number;
  /** The lowest roll that finds the item. */
  hitsFrom: number;
  /** The same as a whole percent. */
  percent: number;
}

/** GATHER-5, GATHER-10: an activity's dice in order, the main item first, at a stage and in a real month (TIME-8). */
export function findDice(gather: StageSkill, seasonal: ItemId, at: StageAt, m?: RealMonth): FindDie[] {
  return balance.gathering.dice[gather].map(({ find, from, die }) => {
    const hitsFrom = find === "seasonal" && m === SEASONAL_MONTH[gather] ? balance.blessings.rareFrom : die;
    return {
      itemId: find === "seasonal" ? seasonal : find,
      from,
      open: stagesBefore(at) >= stagesBefore(from),
      sides: die,
      hitsFrom,
      percent: Math.round(((die - hitsFrom + 1) / die) * 100),
    };
  });
}
