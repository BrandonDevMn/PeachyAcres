import type { RandomInt } from "./character";
import { rollD100 } from "./fishing";
import { findFrom, rareFrom } from "./blessings";
import type { InventoryItem } from "../shared/items";
import { TUNNELS, type Tunnel } from "../shared/tunnels";
import type { Month, RealMonth } from "../shared/types";

// Mining, docs/specs/025-mining.md. Pure: no I/O. A d100, 51 or more finds something (like
// fishing, spec 020), then a d10 (changed from a d6 on 2026-12-18).

/** Energy one swing costs, found or not. */
export const SWING_ENERGY = 10;
/** The d10 roll that finds the tunnel's jewel; below it, Stone (9 or 10 in July, docs/design/time.md). */
export const JEWEL_ON = 10;

/** A swing's dice: the d100, and on a find (51 or more; 41 in May, docs/design/time.md) the d10. */
export function rollSwing(randomInt: RandomInt, month: RealMonth = 12, level = 1): { d100: number; d10: number | null } {
  const d100 = rollD100(randomInt);
  return { d100, d10: d100 >= findFrom("mining", month, level) ? randomInt(10) + 1 : null };
}

/** A known tunnel, or null. */
export function tunnelOf(tunnelId: unknown): Tunnel | null {
  return TUNNELS.find((t) => t.id === tunnelId) ?? null;
}

/** What a swing finds: nothing on a miss, else Stone (d10 1-9) or the tunnel's jewel (10). */
export function findOutcome(tunnel: Tunnel, d10: number | null, month: RealMonth = 12): InventoryItem | null {
  if (d10 === null) return null;
  return { itemId: d10 >= rareFrom("mining", month) ? tunnel.jewel : "stone", quantity: 1 };
}

export type SwingRefusal = "out_of_season" | "no_pickaxe" | "too_tired";

/** Why a swing can't happen, in the spec's order (rule 4), or null if it can. */
export function swingRefusal({
  tunnel,
  month,
  hasPickaxe,
  energy,
}: {
  tunnel: Tunnel;
  month: Month;
  hasPickaxe: boolean;
  energy: number;
}): SwingRefusal | null {
  if (tunnel.month !== month) return "out_of_season";
  if (!hasPickaxe) return "no_pickaxe";
  if (energy < SWING_ENERGY) return "too_tired";
  return null;
}
