import { balance } from "../shared/balance";
import type { CraftCost } from "../shared/types";

// Smelters, docs/design/smelters.md. Pure: no I/O. The numbers are balance.smelting.

/** SMELT-1: smelter N's cost: the first's, doubled for each one before it. */
export function smelterCost(n: number): CraftCost {
  const each = balance.smelting.firstCost * 2 ** (Math.max(1, n) - 1);
  return { stone: each, gold: each };
}

/** SMELT-4: an ore loaded on an earlier day has become an ingot. */
export const isReady = (loadedDay: number | null, today: number): boolean => loadedDay !== null && today > loadedDay;
