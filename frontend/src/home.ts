import { cropFor } from "@shared/crops";
import { ITEMS, type InventoryItem } from "@shared/items";
import type { FieldSlot, Month, PlotSummary } from "@shared/types";
import type { Page } from "./menus";

// What the Crossroads says about today, docs/specs/031-ux-modernization.md rule 7. Everything
// here comes from the field and the backpack the server sent; nothing is made up.

/** Gold in the backpack (0 when there is none). */
export function goldOf(items: readonly InventoryItem[]): number {
  return items.find((i) => i.itemId === "gold")?.quantity ?? 0;
}

/** Spec 044: what the farm holds, added up over every plot. */
export interface FarmCounts {
  ripe: number;
  /** Growing, not ripe, not watered today (the server's needsWater, spec 029). */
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

/** Every plot added up (spec 044: the Crossroads counts all plots). */
export function totalOf(plots: readonly PlotSummary[]): FarmCounts {
  return plots.reduce((t, p) => ({ ripe: t.ripe + p.ripe, thirsty: t.thirsty + p.thirsty, growing: t.growing + p.growing, empty: t.empty + p.empty }), {
    ripe: 0,
    thirsty: 0,
    growing: 0,
    empty: 0,
  });
}

/** Spec 044 rule 4: a plot's row, "3 ripe, 5 need water", "Growing" or "Empty". */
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

export interface TodayLine {
  text: string;
  /** Where tapping the line goes. */
  to: Page;
}

/** Up to three things to do today, most useful first. */
export function todayLines(farm: FarmCounts, items: readonly InventoryItem[], month: Month): TodayLine[] {
  const crop = cropFor(month);
  if (!crop) return [{ text: "The ground is frozen. Try fishing or mining.", to: "fishing" }];
  const lines: TodayLine[] = [];
  // Spec 044: added up over every plot; tapping opens Plots.
  const { ripe, thirsty, empty } = farm;
  if (ripe > 0) lines.push({ text: `Harvest ${plural(ripe, "ripe crop", "ripe crops")}`, to: "plots" });
  if (thirsty > 0) lines.push({ text: `Water ${plural(thirsty, "crop", "crops")}`, to: "plots" });
  if (empty > 0) {
    const seeds = items.find((i) => i.itemId === crop.seed)?.quantity ?? 0;
    lines.push(
      seeds > 0
        ? { text: `Plant ${crop.name.toLowerCase()} (you have ${plural(seeds, "seed", "seeds")})`, to: "plots" }
        : { text: `Buy ${ITEMS.find((i) => i.id === crop.seed)!.name.toLowerCase()} from Petunia`, to: "petunia" },
    );
  }
  return lines.slice(0, 3);
}
