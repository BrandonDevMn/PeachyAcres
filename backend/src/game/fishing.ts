import { POND, PONDS, type Pond, type PondId } from "../shared/ponds";
import type { Tool } from "../shared/tools";

// Fishing, docs/design/gathering.md (GATHER-1, GATHER-2). Pure: no I/O. The dice are gather.ts.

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
