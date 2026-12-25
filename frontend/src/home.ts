import type { InventoryItem } from "@shared/items";
import type { FieldSlot, PlotSummary } from "@shared/types";

// What the field and the backpack add up to (Peachies, thirsty crops). Everything here
// comes from what the server sent; nothing is made up.

/** Peachies in the backpack (0 when there is none). */
export function goldOf(items: readonly InventoryItem[]): number {
  return items.find((i) => i.itemId === "gold")?.quantity ?? 0;
}

/** docs/design/farming.md: what the farm holds, added up over every plot. */
export interface FarmCounts {
  /** Planted, not watered today (the server's needsWater, docs/design/farming.md). */
  thirsty: number;
  /** Planted. */
  growing: number;
  empty: number;
}

/** The counts of one plot's slots. */
export function countsOf(field: readonly FieldSlot[]): FarmCounts {
  return {
    thirsty: field.filter((s) => s.crop !== null && !s.wateredToday).length,
    growing: field.filter((s) => s.crop !== null).length,
    empty: field.filter((s) => s.crop === null).length,
  };
}

/** Every plot added up (docs/design/farming.md: the Crossroads counts all plots). */
export function totalOf(plots: readonly PlotSummary[]): FarmCounts {
  return plots.reduce((t, p) => ({ thirsty: t.thirsty + p.thirsty, growing: t.growing + p.growing, empty: t.empty + p.empty }), {
    thirsty: 0,
    growing: 0,
    empty: 0,
  });
}

/** docs/design/farming.md: a plot's row, "5 need water", "Growing" or "Empty". */
export function plotStatus(p: FarmCounts): string {
  if (p.thirsty > 0) return `${p.thirsty} need${p.thirsty === 1 ? "s" : ""} water`;
  return p.growing > 0 ? "Growing" : "Empty";
}

