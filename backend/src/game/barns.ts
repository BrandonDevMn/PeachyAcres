import { balance } from "../shared/balance";

// Barns and coops, docs/design/animals.md. Pure: no I/O. The numbers are balance.animals.

/** Stalls in every barn (animals come in a later spec). */
export const STALLS = balance.animals.perBuilding;

/** What a barn costs, by the item ids the Bag uses. */
export type BarnCost = { "wood-planks": number; stone: number; gold: number };

/** Building N of a kind: the first's cost in all three, each after doubling them. */
export function buildingCost(first: number, n: number): BarnCost {
  const each = first * 2 ** (Math.max(1, n) - 1);
  return { "wood-planks": each, stone: each, gold: each };
}
/** ANIMAL-1: barns and coops, each on its own count. */
export const barnCost = (barn: number) => buildingCost(balance.animals.firstBarnCost, barn);
export const coopCost = (coop: number) => buildingCost(balance.animals.firstCoopCost, coop);

/** What's still missing for a cost, in the cost's order; empty when there's enough. */
export function shortfall(have: Partial<Record<keyof BarnCost, number>>, cost: BarnCost): { itemId: keyof BarnCost; missing: number }[] {
  return (Object.keys(cost) as (keyof BarnCost)[])
    .map((itemId) => ({ itemId, missing: cost[itemId] - (have[itemId] ?? 0) }))
    .filter((s) => s.missing > 0);
}
