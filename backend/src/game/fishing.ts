import type { RandomInt } from "./character";
import { balance } from "../shared/balance";
import type { InventoryItem } from "../shared/items";
import { PONDS, type Pond, type PondId, pondFor } from "../shared/ponds";
import type { Tool } from "../shared/tools";
import type { Month, RealMonth } from "../shared/types";
import { FIND_FROM, SEASONAL_FISH_FROM, SEASONAL_FISH_MONTH, findFrom } from "./blessings";

// Fishing, docs/design/gathering.md (GATHER-1 to GATHER-6). Pure: no I/O. The route saves what
// these decide.

/** The lowest d100 roll that catches at skill level 1 with no blessing (SKILL-4). */
export const CATCH_FROM = FIND_FROM;
/** The lowest d6 roll that gives the pond's own fish (5 or 6); below it, a Trout. */
export const EXCLUSIVE_FROM = balance.gathering.pondFishFromD6;
/** What old pages still send; it means this season's pond (GATHER-7). */
export const LEGACY_SPOT = "trout-pond";

export function isPondId(id: unknown): id is PondId {
  return PONDS.some((p) => p.id === id);
}

/**
 * The pond a cast is for: a known pond, or the old Trout pond meaning this season's pond.
 * Null for anything else.
 */
export function pondOf(spotId: unknown, month: Month): Pond | null {
  if (spotId === LEGACY_SPOT) return pondFor(month);
  return PONDS.find((p) => p.id === spotId) ?? null;
}

/** A d100: a whole number from 1 to 100, each equally likely. */
export function rollD100(randomInt: RandomInt): number {
  return randomInt(100) + 1;
}

/** A d6: 1 to 6, each equally likely. */
export function rollD6(randomInt: RandomInt): number {
  return randomInt(6) + 1;
}

/**
 * A cast's dice (rule 3.2): the d100, and on a catch whether it is the pond's own fish: a d6 of
 * 5 or 6 (the d6 is in the answer). docs/design/time.md moves the catch line in March (41+), and in June the
 * second roll is a d100 instead, 58 or more (then d6 is null).
 */
export function rollCast(randomInt: RandomInt, month: RealMonth = 12, level = 1, bonus = 0): { d100: number; d6: number | null; pondFish: boolean | null } {
  const d100 = rollD100(randomInt);
  if (d100 < findFrom("fishing", month, level, bonus)) return { d100, d6: null, pondFish: null };
  if (month === SEASONAL_FISH_MONTH) return { d100, d6: null, pondFish: rollD100(randomInt) >= SEASONAL_FISH_FROM };
  const d6 = rollD6(randomInt);
  return { d100, d6, pondFish: d6 >= EXCLUSIVE_FROM };
}

/** What a cast catches at a pond: nothing on a miss, else one of the pond's own fish or `amount` Trout (GATHER-9). */
export function castOutcome(pond: Pond, pondFish: boolean | null, amount: () => number = () => 1): InventoryItem | null {
  if (pondFish === null) return null;
  return pondFish ? { itemId: pond.fish, quantity: 1 } : { itemId: "trout", quantity: amount() };
}

export type CastRefusal = "out_of_season" | "no_fishing_pole" | "too_tired";

/** Why a cast can't happen, checked in the spec's order (rule 3.1), or null if it can. */
export function castRefusal({
  pond,
  month,
  pole,
  energy,
}: {
  pond: Pond;
  month: Month;
  /** The best pole they have. */
  pole: Tool | null;
  energy: number;
}): CastRefusal | null {
  if (pond.month !== month) return "out_of_season";
  if (!pole) return "no_fishing_pole";
  if (energy < pole.energyPerGo) return "too_tired";
  return null;
}
