import type { GameDate, Month } from "../shared/types";

// Each player's own calendar, docs/specs/019-calendar.md. Pure: no I/O.

/** The months in order (rule 1). */
export const MONTHS: readonly Month[] = ["sprong", "soomer", "fumble", "winturr"];
export const DAYS_PER_MONTH = 30;
export const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS.length;

/** The date for a day count (rule 1). Day 0 is Sprong 01, Year 01; below 0 counts as 0. */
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
