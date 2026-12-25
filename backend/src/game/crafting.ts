import { balance } from "../shared/balance";
import { FISH_BY_RARITY } from "../shared/fish";
import type { ItemId } from "../shared/items";
import type { CraftCost, RecipeView } from "../shared/types";

// The workbench's recipes, docs/design/crafting.md, and the kitchen's, docs/design/kitchen.md. Pure: no
// I/O. The numbers are balance.crafting and balance.kitchen.

export const WORKBENCH_COST = balance.crafting.workbenchCost;
export const KITCHEN_COST = balance.kitchen.cost;
export const MAGIC_COST = balance.magic.cost;

const recipesOf = (from: { energy: number; recipes: Record<string, CraftCost> }): readonly RecipeView[] =>
  Object.entries(from.recipes).map(([itemId, needs]) => ({ itemId: itemId as ItemId, needs, energy: from.energy }));

/** CRAFT-3, COOK-2: every recipe, in the order its page shows them. */
export const RECIPES = recipesOf(balance.crafting);
/** MAGIC-2. */
export const SCROLLS = recipesOf(balance.magic);
/** COOK-2: Cooked Fish takes any Common fish. */
export const DISHES = recipesOf(balance.kitchen).map((r): RecipeView => (r.itemId === "cooked-fish" ? { ...r, swap: { item: "trout", for: [...FISH_BY_RARITY.common] } } : r));

/** What a craft takes with the player's pick for its swap, or null when that can't be used in it. */
export function needsWith(recipe: RecipeView, pick: unknown): CraftCost | null {
  if (pick === undefined) return recipe.needs;
  const { swap } = recipe;
  if (!swap || !(swap.for as unknown[]).includes(pick)) return null;
  const { [swap.item]: n, ...rest } = recipe.needs;
  return { ...rest, [pick as ItemId]: n };
}

/** What a cost takes, as a list. */
export const partsOf = (cost: CraftCost) => Object.entries(cost) as [ItemId, number][];

/** What's still missing, in the cost's order; empty when there's enough. */
export const missingFor = (have: Partial<Record<string, number>>, cost: CraftCost) =>
  partsOf(cost)
    .map(([itemId, n]) => ({ itemId, missing: n - (have[itemId] ?? 0) }))
    .filter((m) => m.missing > 0);
