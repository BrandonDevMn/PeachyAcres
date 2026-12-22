import type { RealMonth } from "../shared/types";
import { successFrom } from "./skills";
import { balance } from "../shared/balance";

const B = balance.blessings;

// Monthly blessings, docs/design/time.md (TIME-8 to TIME-12). Pure: no I/O. The real month (1 to
// 12, UTC) is passed in; the numbers are balance.blessings. "10%" means +10 points.

/** The real month for a moment, by the server's clock in UTC (1 January ... 12 December). */
export const realMonthOf = (nowMs: number): RealMonth => (new Date(nowMs).getUTCMonth() + 1) as RealMonth;

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** What each month's blessing does, in plain words (TIME-8, TIME-10). */
export const BLESSING_TEXT: Record<RealMonth, string> = {
  1: "Your energy goes up to 110 this month (normally 100).",
  2: "Your health goes up to 11 this month (normally 10).",
  3: "Fishing finds something more often this month: 60% instead of 50%.",
  4: "Foraging finds something more often this month: 60% instead of 50%.",
  5: "Mining finds something more often this month: 60% instead of 50%.",
  6: "A catch is more often the pond's own seasonal fish this month: 43% instead of 33%.",
  7: "A find in the mines is more often the seasonal jewel this month: 20% instead of 10%.",
  8: "A find in the woods is more often the seasonal discovery this month: 20% instead of 10%.",
  9: "Fewer monsters this month: 5% instead of 10% when you find nothing.",
  10: "More monsters this month: 20% instead of 10% when you find nothing. Watch out!",
  11: "Crops grow faster this month: a seed planted now starts with 1 watered day.",
  12: "Your animals are extra generous this month: milk, eggs and dog finds come 10% more often.",
};

/** The blessing's name: every month has one. */
export const blessingName = (m: RealMonth): string => `Blessing of ${MONTH_NAMES[m - 1]}`;

export type Gather = "fishing" | "mining" | "foraging";
const FIND_MONTH: Record<Gather, RealMonth> = { fishing: 3, foraging: 4, mining: 5 };

/** The usual lowest d100 roll that finds something (51 to 100: half the time). */
export const FIND_FROM = 51;
/** The blessing's extra chance for a gather: +10% in its own blessed month. */
export const findBonus = (gather: Gather, m: RealMonth): number => (FIND_MONTH[gather] === m ? B.findBonus : 0);
/**
 * The lowest d100 roll that finds something: 51 at skill level 1, 41 in the gather's own blessed
 * month, 1 lower per skill level above 1, and lower by the tool's bonus (docs/design/skills.md: they add up).
 */
export const findFrom = (gather: Gather, m: RealMonth, level = 1, tool = 0): number => successFrom(level, findBonus(gather, m) + tool);

/** The lowest d10 roll for the seasonal jewel (July) or discovery (August): 9, else 10. */
export const rareFrom = (gather: "mining" | "foraging", m: RealMonth): number => ((gather === "mining" ? 7 : 8) === m ? B.rareFrom : balance.gathering.rareFromD10);

/** June: a catch's second roll is a d100 and 58 or more is the pond's own fish (43%). */
export const SEASONAL_FISH_MONTH: RealMonth = 6;
export const SEASONAL_FISH_FROM = B.juneSeasonalFishFrom;

/** The highest d20 roll that starts a battle after a gather finds nothing (TIME-8). */
export const encounterUpTo = (m: RealMonth): number => (m === 9 ? B.septemberBattleUpTo : m === 10 ? B.octoberBattleUpTo : balance.combat.battleUpTo);

/** A tenth more: 100 -> 110, 10 -> 11. */
const blessed = (max: number): number => max + Math.floor(max / B.maxDivisor);
/** The energy maximum this month: a tenth more in January. */
export const energyMaxFor = (base: number, m: RealMonth): number => (m === 1 ? blessed(base) : base);
/** The health maximum this month: a tenth more in February. */
export const healthMaxFor = (base: number, m: RealMonth): number => (m === 2 ? blessed(base) : base);

/** Watered days a seed starts with: 1 if planted in November, else 0. */
export const plantedWateredDays = (m: RealMonth): number => (m === 11 ? B.novemberWateredDays : 0);

/** TIME-8: December adds its points to the Ranching chance (milk, eggs, dog adventures). */
export const ranchingBonus = (m: RealMonth): number => (m === 12 ? B.decemberRanchingBonus : 0);
