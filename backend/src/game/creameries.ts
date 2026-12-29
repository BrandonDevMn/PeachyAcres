import { balance } from "../shared/balance";
import type { CraftCost } from "../shared/types";

// Creameries, docs/design/creameries.md. Pure: no I/O. The numbers are balance.creamery. When one is ready is
// the smelters' rule (isReady in smelting.ts).

/** CREAM-1: creamery N's cost: the first's, doubled for each one before it. */
export function creameryCost(n: number): CraftCost {
  const each = balance.creamery.firstCost * 2 ** (Math.max(1, n) - 1);
  return { "wood-planks": each, stone: each, gold: each };
}
