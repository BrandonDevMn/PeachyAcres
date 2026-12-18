import type { RandomInt } from "./character";
import type { InventoryItem } from "../shared/items";

// Fishing, docs/specs/020-fishing.md. Pure: no I/O. The route saves what these decide.

/** Energy one cast costs, caught or not. */
export const CAST_ENERGY = 10;
/** The lowest roll that catches (51 to 100: half the time). */
export const CATCH_FROM = 51;

/** Where you can fish, and what each place's catch is. */
export const FISHING_SPOTS = {
  "trout-pond": { catchItem: "trout" },
} as const;

export type SpotId = keyof typeof FISHING_SPOTS;

export function isSpotId(id: unknown): id is SpotId {
  return typeof id === "string" && Object.hasOwn(FISHING_SPOTS, id);
}

/** A d100: a whole number from 1 to 100, each equally likely. */
export function rollD100(randomInt: RandomInt): number {
  return randomInt(100) + 1;
}

/** What a roll catches at a spot: one of its fish on 51 or more, else nothing. */
export function castOutcome(spot: SpotId, roll: number): InventoryItem | null {
  return roll >= CATCH_FROM ? { itemId: FISHING_SPOTS[spot].catchItem, quantity: 1 } : null;
}

export type CastRefusal = "no_fishing_pole" | "too_tired";

/** Why a cast can't happen, checked in the spec's order (rule 4.2), or null if it can. */
export function castRefusal({ hasPole, energy }: { hasPole: boolean; energy: number }): CastRefusal | null {
  if (!hasPole) return "no_fishing_pole";
  if (energy < CAST_ENERGY) return "too_tired";
  return null;
}
