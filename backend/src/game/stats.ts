import type { PlayerStats } from "../shared/types";

// Energy and health, docs/specs/018-energy-health.md. Pure: no I/O.

/** New characters start full (rule 1). Matches the column defaults in migration 0006. */
export const STARTING_STATS = { energy: 10, energyMax: 10, health: 10, healthMax: 10 } as const;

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

/** The stats as the API sends them. */
export function toStats(row: StatColumns): PlayerStats {
  return { energy: clampStat(row.energy, row.energyMax), health: clampStat(row.health, row.healthMax) };
}
