import { PONDS, type Pond, type PondId, pondFor } from "../shared/ponds";
import type { Tool } from "../shared/tools";
import type { Month } from "../shared/types";

// Fishing, docs/design/gathering.md (GATHER-1, GATHER-2). Pure: no I/O. The dice are gather.ts.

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
  /** The pole in use. */
  pole: Tool | null;
  energy: number;
}): CastRefusal | null {
  if (pond.month !== month) return "out_of_season";
  if (!pole) return "no_fishing_pole";
  if (energy < pole.energyPerGo) return "too_tired";
  return null;
}
