import { balance } from "../shared/balance";
import type { ItemId } from "../shared/items";
import type { CraftCost, RecipeView } from "../shared/types";

// The workbench's recipes, docs/design/crafting.md. Pure: no I/O. The numbers are balance.crafting.

export const WORKBENCH_COST = balance.crafting.workbenchCost;

/** CRAFT-3: every recipe, in the order the workbench shows them. */
export const RECIPES: readonly RecipeView[] = Object.entries(balance.crafting.recipes).map(([itemId, needs]) => ({
  itemId: itemId as ItemId,
  needs,
  energy: balance.crafting.energy,
}));

export const recipeFor = (itemId: unknown): RecipeView | null => RECIPES.find((r) => r.itemId === itemId) ?? null;

/** What a cost takes, as a list. */
export const partsOf = (cost: CraftCost) => Object.entries(cost) as [keyof CraftCost, number][];

/** What's still missing, in the cost's order; empty when there's enough. */
export const missingFor = (have: Partial<Record<string, number>>, cost: CraftCost) =>
  partsOf(cost)
    .map(([itemId, n]) => ({ itemId, missing: n - (have[itemId] ?? 0) }))
    .filter((m) => m.missing > 0);
