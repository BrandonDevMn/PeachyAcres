import { balance } from "../shared/balance";
import type { GameDate, Month } from "../shared/types";

// Each player's own calendar, docs/design/time.md (TIME-1, TIME-2). Pure: no I/O.

/** The months in order (TIME-2). */
export const MONTHS: readonly Month[] = ["sprong", "soomer", "fumble", "winturr"];
export const DAYS_PER_MONTH = balance.time.daysPerMonth;
export const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS.length;

/** The date for a day count (TIME-1). Day 0 is Sprong 01, Year 01; below 0 counts as 0. */
export function dateOf(dayCount: number): GameDate {
  const days = Math.max(0, Math.floor(dayCount));
  const inYear = days % DAYS_PER_YEAR;
  return {
    dayCount: days,
    year: Math.floor(days / DAYS_PER_YEAR) + 1,
    month: MONTHS[Math.floor(inYear / DAYS_PER_MONTH)]!,
    day: (inYear % DAYS_PER_MONTH) + 1,
  };
}
