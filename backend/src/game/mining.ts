import { TUNNELS, type Tunnel } from "../shared/tunnels";
import type { Tool } from "../shared/tools";
import type { Month } from "../shared/types";

// Mining, docs/design/gathering.md. Pure: no I/O. The dice are gather.ts.

/** A known tunnel, or null. */
export function tunnelOf(tunnelId: unknown): Tunnel | null {
  return TUNNELS.find((t) => t.id === tunnelId) ?? null;
}

export type SwingRefusal = "out_of_season" | "no_pickaxe" | "too_tired";

/** Why a swing can't happen, in the spec's order (rule 4), or null if it can. */
export function swingRefusal({
  tunnel,
  month,
  pickaxe,
  energy,
}: {
  tunnel: Tunnel;
  month: Month;
  /** The one in use. */
  pickaxe: Tool | null;
  energy: number;
}): SwingRefusal | null {
  if (tunnel.month !== month) return "out_of_season";
  if (!pickaxe) return "no_pickaxe";
  if (energy < pickaxe.energyPerGo) return "too_tired";
  return null;
}
