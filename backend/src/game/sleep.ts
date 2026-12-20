import { balance } from "../shared/balance";
import type { RealMonth } from "../shared/types";
import { energyMaxFor, healthMaxFor } from "./blessings";
import type { StatColumns } from "./stats";

// Sleep, docs/design/time.md (TIME-5). Pure: no I/O.

/** How many days one sleep moves the calendar. */
export const SLEEP_DAYS = balance.time.daysPerSleep;

/** A character after sleeping: a day later, energy and health full (to this month's maximum, docs/design/time.md). */
export function afterSleep(row: StatColumns & { dayCount: number }, month: RealMonth = 12): StatColumns & { dayCount: number } {
  return {
    dayCount: row.dayCount + SLEEP_DAYS,
    energy: energyMaxFor(row.energyMax, month),
    energyMax: row.energyMax,
    health: healthMaxFor(row.healthMax, month),
    healthMax: row.healthMax,
  };
}
