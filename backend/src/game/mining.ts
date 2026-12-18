import type { InventoryItem } from "../shared/items";
import { TUNNELS, type Tunnel } from "../shared/tunnels";
import type { Month } from "../shared/types";

// Mining, docs/specs/025-mining.md. Pure: no I/O. The dice are fishing's (spec 020): a d100,
// 51 or more finds something, then a d6 (rollCast in game/fishing.ts).

/** Energy one swing costs, found or not. */
export const SWING_ENERGY = 10;
/** The d6 roll that finds the tunnel's jewel; below it, Stone. */
export const JEWEL_ON = 6;

/** A known tunnel, or null. */
export function tunnelOf(tunnelId: unknown): Tunnel | null {
  return TUNNELS.find((t) => t.id === tunnelId) ?? null;
}

/** What a swing finds: nothing on a miss, else Stone (d6 1-5) or the tunnel's jewel (6). */
export function findOutcome(tunnel: Tunnel, d6: number | null): InventoryItem | null {
  if (d6 === null) return null;
  return { itemId: d6 >= JEWEL_ON ? tunnel.jewel : "stone", quantity: 1 };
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
