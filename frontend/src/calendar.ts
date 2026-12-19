import type { GameDate, Month } from "@shared/types";

// How the player's date reads, docs/specs/019-calendar.md rules 5 and 7. The server works out
// the date; the app only names it.

// Spec 036: the names come from the shared list, so the app and the server say the same.
export { MONTH_NAMES } from "@shared/months";
import { MONTH_NAMES } from "@shared/months";

const MONTH_ORDER: readonly Month[] = ["sprong", "soomer", "fumble", "winturr"];

/**
 * The date a day count falls on (spec 019 rule 1). The server owns the calendar; the app uses
 * this only to say what tomorrow will be before asking it (spec 022 rule 2).
 */
export function dateFromDayCount(dayCount: number): GameDate {
  const inYear = dayCount % 120;
  return { dayCount, year: Math.floor(dayCount / 120) + 1, month: MONTH_ORDER[Math.floor(inYear / 30)]!, day: (inYear % 30) + 1 };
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

/** The HUD's date, docs/specs/031-ux-modernization.md rule 2: "Sprong · Day 1 · Year 1". */
export function hudDate({ month, day, year }: GameDate): string {
  return `${MONTH_NAMES[month]} · Day ${day} · Year ${year}`;
}
