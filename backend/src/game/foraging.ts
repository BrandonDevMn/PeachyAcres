import type { RandomInt } from "./character";
import { balance } from "../shared/balance";
import { rollD100 } from "./fishing";
import { findFrom, rareFrom } from "./blessings";
import type { InventoryItem } from "../shared/items";
import type { Tool } from "../shared/tools";
import type { Month, RealMonth } from "../shared/types";
import { WOODLANDS, type Woodland } from "../shared/woodlands";

// Foraging, docs/design/gathering.md. Pure: no I/O. A copy of mining: a d100 finds something,
// then a d10: below the rare roll Oak Wood, else the woodland's discovery.

/** The highest d10 roll that finds Oak Wood; above it, the discovery (8 in August, docs/design/time.md). */
export const WOOD_UNTIL = balance.gathering.rareFromD10 - 1;

/** A known woodland, or null. */
export function woodlandOf(woodlandId: unknown): Woodland | null {
  return WOODLANDS.find((w) => w.id === woodlandId) ?? null;
}

/** A forage's dice: the d100, and on a find (51 or more) the d10. */
export function rollForage(randomInt: RandomInt, month: RealMonth = 12, level = 1, bonus = 0): { d100: number; d10: number | null } {
  const d100 = rollD100(randomInt);
  return { d100, d10: d100 >= findFrom("foraging", month, level, bonus) ? randomInt(10) + 1 : null };
}

/** What a forage finds: nothing on a miss, else Oak Wood (d10 1-9) or the discovery (10). */
export function forageOutcome(woodland: Woodland, d10: number | null, month: RealMonth = 12, amount: () => number = () => 1): InventoryItem | null {
  if (d10 === null) return null;
  return d10 >= rareFrom("foraging", month) ? { itemId: woodland.discovery, quantity: 1 } : { itemId: "oak-wood", quantity: amount() }; // GATHER-9
}

export type ForageRefusal = "out_of_season" | "no_axe" | "too_tired";

/** Why a forage can't happen, in the spec's order (rule 5), or null if it can. */
export function forageRefusal({
  woodland,
  month,
  axe,
  energy,
}: {
  woodland: Woodland;
  month: Month;
  /** The best one they have. */
  axe: Tool | null;
  energy: number;
}): ForageRefusal | null {
  if (woodland.month !== month) return "out_of_season";
  if (!axe) return "no_axe";
  if (energy < axe.energyPerGo) return "too_tired";
  return null;
}
