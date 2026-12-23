import { balance } from "./balance";
import type { ItemId } from "./items";

// What a creamery makes, docs/design/creameries.md (CREAM-3). The numbers are balance.creamery. A load is
// named by what it makes, since Milk goes into all of them.

export type DairyId = keyof typeof balance.creamery.recipes;

export const DAIRY = Object.keys(balance.creamery.recipes) as DairyId[];

/** This, if a creamery makes it, or null. */
export const dairyOf = (id: unknown): DairyId | null => DAIRY.find((d) => d === id) ?? null;

/** Everything loading this takes, as a cost. */
export const dairyNeeds = (id: DairyId): Partial<Record<ItemId, number>> => balance.creamery.recipes[id];
