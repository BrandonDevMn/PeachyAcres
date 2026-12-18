import type { GameDate, Month } from "@shared/types";

// How the player's date reads, docs/specs/019-calendar.md rules 5 and 7. The server works out
// the date; the app only names it.

export const MONTH_NAMES: Record<Month, string> = {
  sprong: "Sprong",
  soomer: "Soomer",
  fumble: "Fumble",
  winturr: "Winturr",
};

const two = (n: number) => String(n).padStart(2, "0");

/** "Sprong 01, Year 01". */
export function formatDate({ month, day, year }: GameDate): string {
  return `${MONTH_NAMES[month]} ${two(day)}, Year ${two(year)}`;
}

/** What VoiceOver reads: "Sprong 1, Year 1". */
export function spokenDate({ month, day, year }: GameDate): string {
  return `${MONTH_NAMES[month]} ${day}, Year ${year}`;
}
