import type { StatColumns } from "./stats";

// Sleep, docs/specs/022-sleep.md rule 3. Pure: no I/O.

/** How many days one sleep moves the calendar. */
export const SLEEP_DAYS = 1;

/** A character after sleeping: a day later, energy and health full. */
export function afterSleep(row: StatColumns & { dayCount: number }): StatColumns & { dayCount: number } {
  return {
    dayCount: row.dayCount + SLEEP_DAYS,
    energy: row.energyMax,
    energyMax: row.energyMax,
    health: row.healthMax,
    healthMax: row.healthMax,
  };
}
