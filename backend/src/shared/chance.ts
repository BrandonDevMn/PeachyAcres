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
  /** GATHER-5: how many of the stage's tickets are its; 0 before it opens and once it's gone. */
  tickets: number;
  /** Whether it has any. */
  open: boolean;
  /** Its share of the tickets, to the nearest percent. */
  percent: number;
}

const listOf = (opens: Partial<Record<ItemId, number>>) => (Object.entries(opens) as [ItemId, number][]).map(([itemId, from]) => ({ itemId, from }));
/** GATHER-10: an activity's finds and the stage each opens at, in the order they open. */
const OPENS: Record<DiceSkill, readonly { itemId: ItemId; from: number }[]> = { mining: listOf(balance.gathering.opens.mining), foraging: listOf(balance.gathering.opens.foraging) };
export const findsOf = (gather: DiceSkill): readonly { itemId: ItemId; from: number }[] => OPENS[gather];

/**
 * GATHER-5: a find's tickets at a stage: 1 as it opens and 1 more a stage for `climb` stages; from then, or from when the next find opens if that's
 * later, 1 fewer a stage, until it's gone. Only stages go in, never which find it is, so none is special. The last find has no next one, so it stays.
 */
export function ticketsAt(stage: number, from: number, next: number = Infinity): number {
  const { climb } = balance.gathering;
  if (stage < from) return 0;
  const fades = Math.max(from + climb, next);
  return stage <= fades ? Math.min(climb, stage - from) + 1 : Math.max(0, climb + 1 - (stage - fades));
}

/** GATHER-5, GATHER-10: an activity's finds in order, with their tickets and shares at a stage. */
export function findsAt(gather: DiceSkill, at: StageAt): Find[] {
  const finds = findsOf(gather);
  const tickets = finds.map(({ from }, i) => ticketsAt(stageNumber(at), from, finds[i + 1]?.from));
  const all = tickets.reduce((a, b) => a + b, 0);
  return finds.map((find, i) => ({ ...find, tickets: tickets[i]!, open: tickets[i]! > 0, percent: Math.round((100 * tickets[i]!) / all) }));
}

/** ACT-17: how good a chance is, in words, and the color of its circle. */
export const ODDS = [
  { from: 80, words: "Very favorable", light: "green" },
  { from: 60, words: "Favorable", light: "green" },
  { from: 40, words: "Neutral", light: "yellow" },
  { from: 20, words: "Unfavorable", light: "red" },
  { from: 0, words: "Very unfavorable", light: "red" },
] as const;
export const oddsOf = (chance: number): (typeof ODDS)[number] => ODDS.find((o) => chance >= o.from)!;
