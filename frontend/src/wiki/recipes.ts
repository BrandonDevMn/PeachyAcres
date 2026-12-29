import { balance } from "@shared/balance";
import type { ItemId } from "@shared/items";
import { isWood, swapOf } from "@shared/swaps";

// Everything the game can make, in one list, docs/design/library.md (LIB-7). The numbers are balance.ts's.

export type MadeAt = "workbench" | "kitchen" | "smelters" | "creamery" | "alchemy" | "magic-table";
export interface Recipe {
  makes: ItemId;
  at: MadeAt;
  needs: Partial<Record<ItemId, number>>;
}
const from = (at: MadeAt, recipes: Record<string, Partial<Record<ItemId, number>>>): Recipe[] => Object.entries(recipes).map(([makes, needs]) => ({ makes: makes as ItemId, at, needs }));

export const RECIPES: readonly Recipe[] = [
  ...from("workbench", balance.crafting.recipes),
  ...from("kitchen", balance.kitchen.recipes),
  ...from("smelters", balance.smelting.recipes),
  ...from("creamery", balance.creamery.recipes),
  ...from("alchemy", balance.alchemy.recipes),
  ...from("magic-table", balance.magic.recipes),
];

/** COOK-2, ALCH-3, CRAFT-9, MAGIC-11: what can stand in for something in it, in a sentence, or null. */
export const swapLine = (r: Recipe): string | null => {
  const swap = swapOf(r.makes);
  if (!swap) return null;
  return isWood(swap.item) ? "Any wood works, and each makes one." : swap.mix ? "Any Common fish work in place of the Trout, and you can mix them." : "Any Common fish works in place of the Trout.";
};
const standsIn = (id: ItemId, r: Recipe) => swapOf(r.makes)?.for.includes(id) ?? false;

export const recipeFor = (id: ItemId): Recipe | null => RECIPES.find((r) => r.makes === id) ?? null;
export const usedIn = (id: ItemId): Recipe[] => RECIPES.filter((r) => r.needs[id] || standsIn(id, r));

/** What Walter builds and Brewce sells: each one's page is its place's. `doubles`: the next one costs twice as much. */
export interface Building {
  id: "barns" | "coops" | "dogs" | "workbench" | "kitchen" | "smelters" | "creamery" | "alchemy" | "magic-table" | "aquarium" | "bonfire";
  /** Who has it: Walter, when left out. */
  seller?: "brewce";
  cost: Partial<Record<ItemId, number>>;
  doubles: boolean;
}
const each = (n: number): Partial<Record<ItemId, number>> => ({ "wood-planks": n, stone: n, gold: n });
export const BUILDINGS: readonly Building[] = [
  { id: "barns", cost: each(balance.animals.firstBarnCost), doubles: true },
  { id: "coops", cost: each(balance.animals.firstCoopCost), doubles: true },
  { id: "dogs", cost: each(balance.animals.firstKennelCost), doubles: true },
  { id: "workbench", cost: balance.crafting.workbenchCost, doubles: false },
  { id: "kitchen", cost: balance.kitchen.cost, doubles: false },
  { id: "smelters", cost: { stone: balance.smelting.firstCost, gold: balance.smelting.firstCost }, doubles: true },
  { id: "creamery", cost: each(balance.creamery.firstCost), doubles: true },
  { id: "alchemy", cost: balance.alchemy.firstCost, doubles: true, seller: "brewce" },
  { id: "magic-table", cost: balance.magic.cost, doubles: false, seller: "brewce" },
  { id: "aquarium", cost: balance.aquarium.cost, doubles: false },
  { id: "bonfire", cost: balance.bonfire.cost, doubles: false },
];
