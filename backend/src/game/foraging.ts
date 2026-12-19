import type { RandomInt } from "./character";
import { CATCH_FROM, rollD100 } from "./fishing";
import type { InventoryItem } from "../shared/items";
import type { Month } from "../shared/types";
import { WOODLANDS, type Woodland } from "../shared/woodlands";

// Foraging, docs/specs/037-foraging.md. Pure: no I/O. A copy of mining (spec 025): a d100, 51 or
// more finds something, then a d10: 1 to 9 Oak Wood, 10 the woodland's discovery.

/** Energy one forage costs, found or not. */
export const FORAGE_ENERGY = 10;
/** The highest d10 roll that finds Oak Wood; above it, the discovery. */
export const WOOD_UNTIL = 9;

/** A known woodland, or null. */
export function woodlandOf(woodlandId: unknown): Woodland | null {
  return WOODLANDS.find((w) => w.id === woodlandId) ?? null;
}

/** A forage's dice: the d100, and on a find (51 or more) the d10. */
export function rollForage(randomInt: RandomInt): { d100: number; d10: number | null } {
  const d100 = rollD100(randomInt);
  return { d100, d10: d100 >= CATCH_FROM ? randomInt(10) + 1 : null };
}

/** What a forage finds: nothing on a miss, else Oak Wood (d10 1-9) or the discovery (10). */
export function forageOutcome(woodland: Woodland, d10: number | null): InventoryItem | null {
  if (d10 === null) return null;
  return { itemId: d10 > WOOD_UNTIL ? woodland.discovery : "oak-wood", quantity: 1 };
}

export type ForageRefusal = "out_of_season" | "no_axe" | "too_tired";

/** Why a forage can't happen, in the spec's order (rule 5), or null if it can. */
export function forageRefusal({
  woodland,
  month,
  hasAxe,
  energy,
}: {
  woodland: Woodland;
  month: Month;
  hasAxe: boolean;
  energy: number;
}): ForageRefusal | null {
  if (woodland.month !== month) return "out_of_season";
  if (!hasAxe) return "no_axe";
  if (energy < FORAGE_ENERGY) return "too_tired";
  return null;
}
