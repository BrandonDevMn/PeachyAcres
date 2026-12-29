import { balance } from "../shared/balance";
import { type MedalColor, type MedalId, medalId } from "../shared/items";

// The Community Center, docs/design/community.md. Pure: no I/O. Every rule here is the
// user's (2026-12-19). Times are ms since the epoch; weeks run Monday 00:00 UTC to Sunday.

export const DAY_MS = 86_400_000;
export const WEEK_MS = 7 * DAY_MS;

/** The loop's goals, one per week, in order. */
export const GOAL_ITEMS = ["wood-planks", "stone"] as const;
export type GoalItem = (typeof GOAL_ITEMS)[number];
/** Loop 1 asks for 20 of each. */
export const FIRST_GOAL = balance.community.firstGoal;
/** Places 1 to 3 get these medals. */
export const MEDALS: readonly MedalColor[] = ["gold", "silver", "bronze"];

/** The Monday 00:00 UTC that starts the week holding this moment. (1 Jan 1970 was a Thursday.) */
export function weekStartOf(now: number): number {
  const day = Math.floor(now / DAY_MS);
  return (day - ((day + 3) % 7)) * DAY_MS;
}

/** A loop's amount: 20, then 50% more each loop, rounded up (20, 30, 45, 68, 102 ...). */
export function goalAmount(loop: number): number {
  let amount: number = FIRST_GOAL;
  for (let i = 1; i < loop; i++) amount = Math.ceil(amount * balance.community.loopGrowth);
  return amount;
}

/** Where a week sits: its loop (the medal tier) and step (0 planks, 1 stone; 2 was Trout, in weeks from before COMM-1 dropped it). */
export interface Plan {
  loop: number;
  step: number;
}
export const FIRST_PLAN: Plan = { loop: 1, step: 0 };

/** The week's goal for a plan. */
export const goalOf = (plan: Plan): { itemId: GoalItem; goal: number; tier: number } => ({
  itemId: GOAL_ITEMS[plan.step]!,
  goal: goalAmount(plan.loop),
  tier: plan.loop,
});

/**
 * The plan after a week: the next step (a new loop after the last) if it met its goal and was the
 * week just before; otherwise the loop starts over. A week nobody played counts as missed.
 */
export function nextPlan(prev: Plan, met: boolean, followsDirectly: boolean): Plan {
  if (!met || !followsDirectly) return FIRST_PLAN;
  return prev.step + 1 < GOAL_ITEMS.length ? { loop: prev.loop, step: prev.step + 1 } : { loop: prev.loop + 1, step: 0 };
}

export interface Giver {
  farmId: string;
  given: number;
  /** When they reached their total (their last gift). */
  reachedAt: number;
}

/** The leaderboard: most given first; a tie goes to whoever got there first. */
export function ranking<T extends Giver>(givers: readonly T[]): T[] {
  return [...givers].sort((a, b) => b.given - a.given || a.reachedAt - b.reachedAt || (a.farmId < b.farmId ? -1 : 1));
}

/** The medals for a finished week: none if the goal was missed, else the top 3 (or fewer). */
export function awards(givers: readonly Giver[], goal: number, tier: number): { farmId: string; place: number; itemId: MedalId }[] {
  const total = givers.reduce((sum, g) => sum + g.given, 0);
  if (total < goal) return [];
  return ranking(givers)
    .slice(0, MEDALS.length)
    .map((g, i) => ({ farmId: g.farmId, place: i + 1, itemId: medalId(MEDALS[i]!, tier) }));
}

/** A gift amount: a whole number, 1 or more (at most 9,999 at once). */
export const isGiftQuantity = (q: unknown): q is number => typeof q === "number" && Number.isInteger(q) && q >= 1 && q <= balance.community.maxGift;
