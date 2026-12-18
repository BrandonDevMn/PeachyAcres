import type { RandomInt } from "./character";
import type { InventoryItem } from "../shared/items";
import { PONDS, type Pond, type PondId, pondFor } from "../shared/ponds";
import type { Month } from "../shared/types";

// Fishing, docs/specs/020-fishing.md and 021-seasonal-ponds.md. Pure: no I/O. The route saves
// what these decide.

/** Energy one cast costs, caught or not. */
export const CAST_ENERGY = 10;
/** The lowest d100 roll that catches (51 to 100: half the time). */
export const CATCH_FROM = 51;
/** The lowest d6 roll that gives the pond's own fish (5 or 6); below it, a Trout. */
export const EXCLUSIVE_FROM = 5;
/** What old pages (spec 020) still send; it means this season's pond (spec 021 rule 7). */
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

/** A cast's dice: the d100, and on a catch the d6 (rule 3.2). */
export function rollCast(randomInt: RandomInt): { d100: number; d6: number | null } {
  const d100 = rollD100(randomInt);
  return { d100, d6: d100 >= CATCH_FROM ? rollD6(randomInt) : null };
}

/** What the dice catch at a pond: nothing on a miss, else a Trout (d6 1-4) or the pond's fish. */
export function castOutcome(pond: Pond, d6: number | null): InventoryItem | null {
  if (d6 === null) return null;
  return { itemId: d6 >= EXCLUSIVE_FROM ? pond.fish : "trout", quantity: 1 };
}

export type CastRefusal = "out_of_season" | "no_fishing_pole" | "too_tired";

/** Why a cast can't happen, checked in the spec's order (rule 3.1), or null if it can. */
export function castRefusal({
  pond,
  month,
  hasPole,
  energy,
}: {
  pond: Pond;
  month: Month;
  hasPole: boolean;
  energy: number;
}): CastRefusal | null {
  if (pond.month !== month) return "out_of_season";
  if (!hasPole) return "no_fishing_pole";
  if (energy < CAST_ENERGY) return "too_tired";
  return null;
}
