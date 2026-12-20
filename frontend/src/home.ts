import { cropFor } from "@shared/crops";
import type { InventoryItem } from "@shared/items";
import type { FieldSlot, Month, PlotSummary } from "@shared/types";

// What the Crossroads says about the farm, docs/ux/app-shell.md SHELL-7. Everything
// here comes from the field and the backpack the server sent; nothing is made up.

/** Gold in the backpack (0 when there is none). */
export function goldOf(items: readonly InventoryItem[]): number {
  return items.find((i) => i.itemId === "gold")?.quantity ?? 0;
}

/** docs/design/farming.md: what the farm holds, added up over every plot. */
export interface FarmCounts {
  ripe: number;
  /** Growing, not ripe, not watered today (the server's needsWater, docs/design/farming.md). */
  thirsty: number;
  /** Planted and not ripe. */
  growing: number;
  empty: number;
}

/** The counts of one plot's slots. */
export function countsOf(field: readonly FieldSlot[]): FarmCounts {
  return {
    ripe: field.filter((s) => s.crop !== null && s.ripe).length,
    thirsty: field.filter((s) => s.crop !== null && !s.ripe && !s.wateredToday).length,
    growing: field.filter((s) => s.crop !== null && !s.ripe).length,
    empty: field.filter((s) => s.crop === null).length,
  };
}

/** Every plot added up (docs/design/farming.md: the Crossroads counts all plots). */
export function totalOf(plots: readonly PlotSummary[]): FarmCounts {
  return plots.reduce((t, p) => ({ ripe: t.ripe + p.ripe, thirsty: t.thirsty + p.thirsty, growing: t.growing + p.growing, empty: t.empty + p.empty }), {
    ripe: 0,
    thirsty: 0,
    growing: 0,
    empty: 0,
  });
}

/** docs/design/farming.md: a plot's row, "3 ripe, 5 need water", "Growing" or "Empty". */
export function plotStatus(p: FarmCounts): string {
  const parts = [p.ripe > 0 ? `${p.ripe} ripe` : null, p.thirsty > 0 ? `${p.thirsty} need${p.thirsty === 1 ? "s" : ""} water` : null].filter(Boolean);
  if (parts.length) return parts.join(", ");
  return p.growing > 0 ? "Growing" : "Empty";
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The "Your farm" tile's subtitle. */
export function farmSubtitle(farm: FarmCounts, month: Month): string {
  const ripe = farm.ripe;
  if (ripe > 0) return `${plural(ripe, "crop", "crops")} ready`;
  const thirsty = farm.thirsty;
  if (thirsty > 0) return `${plural(thirsty, "crop needs", "crops need")} water`;
  return cropFor(month) ? "All quiet" : "Frozen for Winter";
}
