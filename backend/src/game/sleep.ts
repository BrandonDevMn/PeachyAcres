import type { RealMonth } from "../shared/types";
import { energyMaxFor, healthMaxFor } from "./blessings";
import type { StatColumns } from "./stats";

// Sleep, docs/specs/022-sleep.md rule 3. Pure: no I/O.

/** How many days one sleep moves the calendar. */
export const SLEEP_DAYS = 1;

/** A character after sleeping: a day later, energy and health full (to this month's maximum, spec 042). */
export function afterSleep(row: StatColumns & { dayCount: number }, month: RealMonth = 12): StatColumns & { dayCount: number } {
  return {
    dayCount: row.dayCount + SLEEP_DAYS,
    energy: energyMaxFor(row.energyMax, month),
    energyMax: row.energyMax,
    health: healthMaxFor(row.healthMax, month),
    healthMax: row.healthMax,
  };
}
