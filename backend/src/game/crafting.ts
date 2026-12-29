import { balance } from "../shared/balance";
import type { ItemId } from "../shared/items";
import { swapOf } from "../shared/swaps";
import type { CraftCost, RecipeView } from "../shared/types";

// The workbench's recipes, docs/design/crafting.md, and the kitchen's, docs/design/kitchen.md. Pure: no
// I/O. The numbers are balance.crafting and balance.kitchen.

export const WORKBENCH_COST = balance.crafting.workbenchCost;
export const KITCHEN_COST = balance.kitchen.cost;
export const MAGIC_COST = balance.magic.cost;

const recipesOf = (from: { energy: number; recipes: Record<string, CraftCost> }): readonly RecipeView[] =>
  Object.entries(from.recipes).map(([itemId, needs]) => {
    const swap = swapOf(itemId);
    return { itemId: itemId as ItemId, needs, energy: from.energy, ...(swap && { swap }) };
  });

/** CRAFT-3, COOK-2: every recipe, in the order its page shows them. CRAFT-9: planks cost no energy, and come many at a time. */
export const RECIPES = recipesOf(balance.crafting).map((r): RecipeView => (r.itemId === "wood-planks" ? { ...r, energy: balance.crafting.planksEnergy, most: balance.crafting.mostPlanks } : r));
/** MAGIC-2, MAGIC-11: the scrolls and the runes. */
export const SCROLLS = recipesOf(balance.magic);
/** COOK-2: Cooked Fish takes any Common fish. */
export const DISHES = recipesOf(balance.kitchen);

const isCount = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1;

/** CRAFT-9: how many a request makes, or null for a number that can't be asked for. */
export const countOf = (recipe: RecipeView, asked: unknown): number | null => (asked === undefined ? 1 : isCount(asked) && asked <= (recipe.most ?? 1) ? asked : null);

/** What `count` crafts take with the player's pick for its swap, or null when that can't be used in it. MAGIC-11: a mix says how many of each. */
export function needsWith(recipe: RecipeView, pick: unknown, count = 1): CraftCost | null {
  const needs = Object.fromEntries(partsOf(recipe.needs).map(([id, n]) => [id, n * count])) as CraftCost;
  if (pick === undefined) return needs;
  const { swap } = recipe;
  if (!swap) return null;
  const { [swap.item]: n, ...rest } = needs;
  if (typeof pick === "object" && pick !== null && !Array.isArray(pick)) {
    const parts = Object.entries(pick);
    if (!swap.mix || !parts.every(([id, m]) => (swap.for as string[]).includes(id) && isCount(m))) return null;
    return parts.reduce((all, [, m]) => all + m, 0) === n ? { ...rest, ...(pick as CraftCost) } : null;
  }
  return (swap.for as unknown[]).includes(pick) ? { ...rest, [pick as ItemId]: n } : null;
}

/** What a cost takes, as a list. */
export const partsOf = (cost: CraftCost) => Object.entries(cost) as [ItemId, number][];

/** What's still missing, in the cost's order; empty when there's enough. */
export const missingFor = (have: Partial<Record<string, number>>, cost: CraftCost) =>
  partsOf(cost)
    .map(([itemId, n]) => ({ itemId, missing: n - (have[itemId] ?? 0) }))
    .filter((m) => m.missing > 0);
