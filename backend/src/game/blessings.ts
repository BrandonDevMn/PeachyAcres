import type { RealMonth, StageSkill } from "../shared/types";
import { findBonus } from "../shared/chance";
import { successFrom } from "./skills";
import { balance } from "../shared/balance";
import { BLESSING_TEXT } from "../shared/blessing-text";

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

export { BLESSING_TEXT };

/** The blessing's name: every month has one. */
export const blessingName = (m: RealMonth): string => `Blessing of ${MONTH_NAMES[m - 1]}`;

export { findBonus };

/** The usual lowest d100 roll that finds something, at skill level 1. */
export const FIND_FROM = successFrom(1);
/**
 * The lowest d100 roll that finds something: FIND_FROM at skill level 1, lower in the gather's own blessed
 * month, 1 lower per skill level above 1, and lower by the tool's bonus (docs/design/skills.md: they add up).
 */
export const findFrom = (gather: StageSkill, m: RealMonth, level = 1, tool = 0): number => successFrom(level, findBonus(gather, m) + tool);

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
