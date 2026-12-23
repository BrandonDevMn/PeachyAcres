import { TUNNEL, TUNNELS, type Tunnel } from "../shared/tunnels";
import type { Tool } from "../shared/tools";

// Mining, docs/design/gathering.md. Pure: no I/O. The dice are gather.ts.

/** The open tunnel, for any tunnel an old page may name (GATHER-7), or null for anything else. */
export const tunnelOf = (id: unknown): Tunnel | null => (id === TUNNEL.id || TUNNELS.some((x) => x.id === id) ? TUNNEL : null);

export type SwingRefusal = "no_pickaxe" | "too_tired";

/** Why a swing can't happen, in the spec's order (rule 4), or null if it can. */
export function swingRefusal({
  pickaxe,
  energy,
}: {
  /** The one in use. */
  pickaxe: Tool | null;
  energy: number;
}): SwingRefusal | null {
  if (!pickaxe) return "no_pickaxe";
  if (energy < pickaxe.energyPerGo) return "too_tired";
  return null;
}
