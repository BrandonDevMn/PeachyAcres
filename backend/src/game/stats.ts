import type { PlayerStats, RealMonth } from "../shared/types";
import { energyMaxFor, healthMaxFor } from "./blessings";

// Energy and health, docs/specs/018-energy-health.md. Pure: no I/O.

/** New characters start full (rule 1): energy 100 of 100 since 2026-12-18, health 10 of 10. The column
 * defaults (migration 0006) stay 10, so characters made before keep 10 of 10. */
export const STARTING_STATS = { energy: 100, energyMax: 100, health: 10, healthMax: 10 } as const;

export interface StatColumns {
  energy: number;
  energyMax: number;
  health: number;
  healthMax: number;
}

/** A whole number from 0 to max (rule 1). A maximum below 0 counts as 0. */
export function clampStat(current: number, max: number): { current: number; max: number } {
  const top = Math.max(0, Math.floor(max));
  return { current: Math.min(top, Math.max(0, Math.floor(current))), max: top };
}

/**
 * The stats as the API sends them, with this month's maximums (spec 042: a tenth more energy in
 * January, health in February). Anything above the month's maximum shows as the maximum.
 */
export function toStats(row: StatColumns, month: RealMonth): PlayerStats {
  return {
    energy: clampStat(row.energy, energyMaxFor(row.energyMax, month)),
    health: clampStat(row.health, healthMaxFor(row.healthMax, month)),
  };
}
