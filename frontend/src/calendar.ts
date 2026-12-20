import type { GameDate, Month } from "@shared/types";

// How the player's date reads, docs/design/time.md (TIME-3). The server works out the date; the
// app only names it.
import { balance } from "@shared/balance";

// docs/design/time.md: the names come from the shared list, so the app and the server say the same.
export { MONTH_NAMES } from "@shared/months";
import { MONTH_NAMES } from "@shared/months";

const MONTH_ORDER: readonly Month[] = ["sprong", "soomer", "fumble", "winturr"];

/**
 * The date a day count falls on (docs/design/time.md). The server owns the calendar; the app uses
 * this only to say what tomorrow will be before asking it (docs/design/time.md).
 */
export function dateFromDayCount(dayCount: number): GameDate {
  const perMonth = balance.time.daysPerMonth;
  const perYear = perMonth * MONTH_ORDER.length;
  const inYear = dayCount % perYear;
  return { dayCount, year: Math.floor(dayCount / perYear) + 1, month: MONTH_ORDER[Math.floor(inYear / perMonth)]!, day: (inYear % perMonth) + 1 };
}

const two = (n: number) => String(n).padStart(2, "0");

/** "Sprong 01, Year 01". */
export function formatDate({ month, day, year }: GameDate): string {
  return `${MONTH_NAMES[month]} ${two(day)}, Year ${two(year)}`;
}

/** What VoiceOver reads: "Sprong 1, Year 1". */
export function spokenDate({ month, day, year }: GameDate): string {
  return `${MONTH_NAMES[month]} ${day}, Year ${year}`;
}

/** The long date: "Sprong · Day 1 · Year 1". */
export function hudDate({ month, day, year }: GameDate): string {
  return `${MONTH_NAMES[month]} · Day ${day} · Year ${year}`;
}
