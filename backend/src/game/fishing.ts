import { type FishId, RARITIES, type Rarity, fishBiting, rarityOdds } from "../shared/fish";
import { POND, PONDS, type Pond, type PondId } from "../shared/ponds";
import type { Tool } from "../shared/tools";
import type { Month, RealMonth } from "../shared/types";
import { findFrom } from "./blessings";
import type { RandomInt } from "./character";
import { rollD100 } from "./gather";

// Fishing, docs/design/fishing.md and gathering.md (GATHER-1, GATHER-2). Pure: no I/O.

/** What old pages still send; it means the pond that's open (GATHER-7). */
export const LEGACY_SPOT = "trout-pond";

export function isPondId(id: unknown): id is PondId {
  return PONDS.some((p) => p.id === id);
}

/** The open pond, for a cast at any pond an old page may name (GATHER-7), or null for anything else. */
export const pondOf = (spotId: unknown): Pond | null => (spotId === POND.id || spotId === LEGACY_SPOT || isPondId(spotId) ? POND : null);

export type CastRefusal = "no_fishing_pole" | "too_tired";

/** Why a cast can't happen, checked in the spec's order (rule 3.1), or null if it can. */
export function castRefusal({
  pole,
  energy,
}: {
  /** The pole in use. */
  pole: Tool | null;
  energy: number;
}): CastRefusal | null {
  if (!pole) return "no_fishing_pole";
  if (energy < pole.energyPerGo) return "too_tired";
  return null;
}

/** The odds have three decimals at most, so a roll of 1 to 100,000 is exact. */
const ROLL = 1000;
export const RARITY_SIDES = 100 * ROLL;

/** FISH-3: the rarity a roll of 1 to RARITY_SIDES lands on, Common lowest; FISH-4: `rareTimes` is the pole's Fortune. */
export function rarityAt(roll: number, rareTimes = 1): Rarity {
  const odds = rarityOdds(rareTimes);
  let top = 0;
  for (const rarity of RARITIES) {
    top += Math.round(odds[rarity] * ROLL);
    if (roll <= top) return rarity;
  }
  return "common"; // past the end: only if the odds came to less than 100, which a test forbids
}

/** FISH-2, FISH-4, FISH-5, FISH-9: something bites or not, then the rarity, then which fish of the season. The first depends on the player, the second only on Fortune. */
export function rollCast(randomInt: RandomInt, { month, season, level, pole }: { month: RealMonth; season: Month; level: number; pole: Tool }): { d100: number; caught: { fish: FishId; rarity: Rarity } | null } {
  const d100 = rollD100(randomInt);
  if (d100 < findFrom("fishing", month, level, pole.bonus)) return { d100, caught: null };
  const rarity = rarityAt(randomInt(RARITY_SIDES) + 1, pole.rareTimes);
  const fish = fishBiting(rarity, season);
  return { d100, caught: { fish: fish[randomInt(fish.length)]!, rarity } };
}
