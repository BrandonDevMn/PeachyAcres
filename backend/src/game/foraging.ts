import type { Tool } from "../shared/tools";
import type { Month } from "../shared/types";
import { WOODLANDS, type Woodland } from "../shared/woodlands";

// Foraging, docs/design/gathering.md. Pure: no I/O. The dice are gather.ts.

/** A known woodland, or null. */
export function woodlandOf(woodlandId: unknown): Woodland | null {
  return WOODLANDS.find((w) => w.id === woodlandId) ?? null;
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
  /** The one in use. */
  axe: Tool | null;
  energy: number;
}): ForageRefusal | null {
  if (woodland.month !== month) return "out_of_season";
  if (!axe) return "no_axe";
  if (energy < axe.energyPerGo) return "too_tired";
  return null;
}
