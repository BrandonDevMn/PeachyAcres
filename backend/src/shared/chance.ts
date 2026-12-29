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
  /** GATHER-10: whether it's in the pool at the stage being played. */
  open: boolean;
  /** Its share of the pool there, out of 100; 0 when it isn't open. */
  percent: number;
}

/** Whole numbers near these that add up to `total`. With `firstDown` the first is rounded down before the others, so it never grows from one stage to the next. */
function whole(exact: readonly number[], total: number, firstDown = false): number[] {
  const out = exact.map((x) => Math.floor(x + 1e-9));
  const left = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => ({ i, rest: x - out[i]! })).sort((a, b) => (firstDown ? Number(a.i === 0) - Number(b.i === 0) : 0) || b.rest - a.rest || a.i - b.i);
  for (const { i } of order.slice(0, left)) out[i]!++;
  return out;
}

type Pool = readonly { stage: number; shares: Partial<Record<ItemId, number>> }[];

/** GATHER-5: an activity's finds and the stage each opens at, in the order they open, the main one first. */
const OPENS: Record<DiceSkill, { itemId: ItemId; from: number }[]> = { mining: [], foraging: [] };
for (const gather of ["mining", "foraging"] as const)
  for (const { stage, shares } of balance.gathering.pools[gather] as Pool)
    for (const itemId of Object.keys(shares) as ItemId[]) if (!OPENS[gather].some((f) => f.itemId === itemId)) OPENS[gather].push({ itemId, from: stage });
export const findsOf = (gather: DiceSkill): readonly { itemId: ItemId; from: number }[] => OPENS[gather];

/**
 * GATHER-5, GATHER-10: an activity's finds in order, the main one first, with their shares of the pool at a stage. MAGIC-4: Fortune moves up to
 * that many points from the main find to the others open, by their size.
 */
export function findsAt(gather: DiceSkill, at: StageAt, fortune = 0): Find[] {
  const n = stageNumber(at);
  const pool = balance.gathering.pools[gather] as Pool;
  const before = pool.filter((p) => p.stage <= n).at(-1)!;
  const after = pool.find((p) => p.stage >= n) ?? before;
  const way = after.stage === before.stage ? 0 : (n - before.stage) / (after.stage - before.stage);
  let shares = whole(findsOf(gather).map(({ itemId }) => (before.shares[itemId] ?? 0) * (1 - way) + (after.shares[itemId] ?? 0) * way), 100, true);
  const others = 100 - shares[0]!;
  const moved = others ? Math.min(fortune, shares[0]!) : 0;
  if (moved) shares = [shares[0]! - moved, ...whole(shares.slice(1).map((s) => (s * (others + moved)) / others), others + moved)];
  return findsOf(gather).map((find, i) => ({ ...find, open: n >= find.from, percent: shares[i]! }));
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
