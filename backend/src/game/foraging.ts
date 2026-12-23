import type { Tool } from "../shared/tools";
import { WOODLAND, WOODLANDS, type Woodland } from "../shared/woodlands";

// Foraging, docs/design/gathering.md. Pure: no I/O. The dice are gather.ts.

/** The open woodland, for any woodland an old page may name (GATHER-7), or null for anything else. */
export const woodlandOf = (id: unknown): Woodland | null => (id === WOODLAND.id || WOODLANDS.some((x) => x.id === id) ? WOODLAND : null);

export type ForageRefusal = "no_axe" | "too_tired";

/** Why a forage can't happen, in the spec's order (rule 5), or null if it can. */
export function forageRefusal({
  axe,
  energy,
}: {
  /** The one in use. */
  axe: Tool | null;
  energy: number;
}): ForageRefusal | null {
  if (!axe) return "no_axe";
  if (energy < axe.energyPerGo) return "too_tired";
  return null;
}
