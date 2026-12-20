import { balance } from "../shared/balance";
import type { PlayerStats, RealMonth } from "../shared/types";
import { energyMaxFor, healthMaxFor } from "./blessings";

// Energy and health, docs/design/player.md (PLAYER-9 to PLAYER-11). Pure: no I/O.

/** New characters start full (PLAYER-9). The column defaults (migration 0006) stay 10, so
 * characters made before keep what they had. */
export const STARTING_STATS = {
  energy: balance.player.startEnergy,
  energyMax: balance.player.startEnergy,
  health: balance.player.startHealth,
  healthMax: balance.player.startHealth,
} as const;

export interface StatColumns {
  energy: number;
  energyMax: number;
  health: number;
  healthMax: number;
}

/** A whole number from 0 to max (PLAYER-10). A maximum below 0 counts as 0. */
export function clampStat(current: number, max: number): { current: number; max: number } {
  const top = Math.max(0, Math.floor(max));
  return { current: Math.min(top, Math.max(0, Math.floor(current))), max: top };
}

/**
 * The stats as the API sends them, with this month's maximums (docs/design/time.md: a tenth more energy in
 * January, health in February). Anything above the month's maximum shows as the maximum.
 */
export function toStats(row: StatColumns, month: RealMonth): PlayerStats {
  return {
    energy: clampStat(row.energy, energyMaxFor(row.energyMax, month)),
    health: clampStat(row.health, healthMaxFor(row.healthMax, month)),
  };
}
