import type { RandomInt } from "./character";
import { balance } from "../shared/balance";
import { rollD100 } from "./fishing";
import { findFrom, rareFrom } from "./blessings";
import type { InventoryItem } from "../shared/items";
import { TUNNELS, type Tunnel } from "../shared/tunnels";
import type { Tool } from "../shared/tools";
import type { Month, RealMonth } from "../shared/types";

// Mining, docs/design/gathering.md. Pure: no I/O. A d100 finds something (like fishing), then a d10.

/** The d10 roll that finds the tunnel's jewel; below it, Stone (9 or 10 in July, docs/design/time.md). */
export const JEWEL_ON = balance.gathering.rareFromD10;

/** A swing's dice: the d100, and on a find (51 or more; 41 in May, docs/design/time.md) the d10. */
export function rollSwing(randomInt: RandomInt, month: RealMonth = 12, level = 1, bonus = 0): { d100: number; d10: number | null } {
  const d100 = rollD100(randomInt);
  return { d100, d10: d100 >= findFrom("mining", month, level, bonus) ? randomInt(10) + 1 : null };
}

/** A known tunnel, or null. */
export function tunnelOf(tunnelId: unknown): Tunnel | null {
  return TUNNELS.find((t) => t.id === tunnelId) ?? null;
}

/** What a swing finds: nothing on a miss, else Stone (d10 1-9) or the tunnel's jewel (10). */
export function findOutcome(tunnel: Tunnel, d10: number | null, month: RealMonth = 12, amount: () => number = () => 1): InventoryItem | null {
  if (d10 === null) return null;
  return d10 >= rareFrom("mining", month) ? { itemId: tunnel.jewel, quantity: 1 } : { itemId: "stone", quantity: amount() }; // GATHER-9
}

export type SwingRefusal = "out_of_season" | "no_pickaxe" | "too_tired";

/** Why a swing can't happen, in the spec's order (rule 4), or null if it can. */
export function swingRefusal({
  tunnel,
  month,
  pickaxe,
  energy,
}: {
  tunnel: Tunnel;
  month: Month;
  /** The best one they have. */
  pickaxe: Tool | null;
  energy: number;
}): SwingRefusal | null {
  if (tunnel.month !== month) return "out_of_season";
  if (!pickaxe) return "no_pickaxe";
  if (energy < pickaxe.energyPerGo) return "too_tired";
  return null;
}
