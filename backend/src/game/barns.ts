import { balance } from "../shared/balance";

// Barns and coops, docs/design/animals.md. Pure: no I/O. The numbers are balance.animals.

/** Stalls in every barn (animals come in a later spec). */
export const STALLS = balance.animals.perBuilding;

/** What a barn costs, by the item ids the Bag uses. */
export type BarnCost = { "oak-wood": number; stone: number; gold: number };

/** Barn N's cost: 100 Oak Wood, 100 Stone and 100 Gold for the first, each after doubling all three. */
export function barnCost(barn: number): BarnCost {
  const each = balance.animals.firstBuildingCost * 2 ** (Math.max(1, barn) - 1);
  return { "oak-wood": each, stone: each, gold: each };
}

/** What's still missing for a cost, in the cost's order; empty when there's enough. */
export function shortfall(have: Partial<Record<keyof BarnCost, number>>, cost: BarnCost): { itemId: keyof BarnCost; missing: number }[] {
  return (Object.keys(cost) as (keyof BarnCost)[])
    .map((itemId) => ({ itemId, missing: cost[itemId] - (have[itemId] ?? 0) }))
    .filter((s) => s.missing > 0);
}
