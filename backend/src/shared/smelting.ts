import type { ItemId } from "./items";

// What a smelter makes of each ore, docs/design/smelters.md (SMELT-3). The numbers are balance.smelting.

export const SMELTS = [
  { ore: "iron-ore", ingot: "iron-ingot" },
  { ore: "gold-ore", ingot: "gold-ingot" },
] as const satisfies readonly { ore: ItemId; ingot: ItemId }[];

export type OreId = (typeof SMELTS)[number]["ore"];
export type IngotId = (typeof SMELTS)[number]["ingot"];

/** The ingot an ore becomes, or null for anything that isn't smelted. */
export const ingotOf = (ore: unknown): IngotId | null => SMELTS.find((s) => s.ore === ore)?.ingot ?? null;
