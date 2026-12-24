import { balance } from "./balance";
import type { ItemId } from "./items";

// What a smelter makes, docs/design/smelters.md (SMELT-3). The numbers are balance.smelting. "ore" is the
// thing that names a load (Oak Wood too): the API and the database call it that.

export const SMELTS = [
  { ore: "copper-ore", ingot: "copper-ingot" },
  { ore: "iron-ore", ingot: "iron-ingot" },
  { ore: "gold-ore", ingot: "gold-ingot" },
  { ore: "darksteel-ore", ingot: "darksteel-ingot" },
  { ore: "mythreal-ore", ingot: "mythreal-ingot" },
  { ore: "adamantine-ore", ingot: "adamantine-ingot" },
  { ore: "necronium-ore", ingot: "necronium-ingot" },
  { ore: "sand", ingot: "glass" },
  { ore: "oak-wood", ingot: "coal" },
] as const satisfies readonly { ore: ItemId; ingot: ItemId }[];

export type OreId = (typeof SMELTS)[number]["ore"];
export type IngotId = (typeof SMELTS)[number]["ingot"];

/** What an ore (or Sand, or Oak Wood) becomes, or null for anything that isn't smelted. */
export const ingotOf = (ore: unknown): IngotId | null => SMELTS.find((s) => s.ore === ore)?.ingot ?? null;

/** Everything loading this takes, as a cost. */
export const smeltNeeds = (ore: OreId): Partial<Record<ItemId, number>> => balance.smelting.recipes[ingotOf(ore)!];
