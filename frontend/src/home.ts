import { cropFor } from "@shared/crops";
import { ITEMS, type InventoryItem } from "@shared/items";
import type { FieldSlot, Month } from "@shared/types";
import type { Page } from "./menus";

// What the Crossroads says about today, docs/specs/031-ux-modernization.md rule 7. Everything
// here comes from the field and the backpack the server sent; nothing is made up.

/** Gold in the backpack (0 when there is none). */
export function goldOf(items: readonly InventoryItem[]): number {
  return items.find((i) => i.itemId === "gold")?.quantity ?? 0;
}

const ripeCount = (field: readonly FieldSlot[]) => field.filter((s) => s.crop !== null && s.ripe).length;
// The same rule as the server's needsWater (spec 029): growing, not ripe, not watered today.
const thirstyCount = (field: readonly FieldSlot[]) => field.filter((s) => s.crop !== null && !s.ripe && !s.wateredToday).length;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The "Your farm" tile's subtitle. */
export function farmSubtitle(field: readonly FieldSlot[], month: Month): string {
  const ripe = ripeCount(field);
  if (ripe > 0) return `${plural(ripe, "crop", "crops")} ready`;
  const thirsty = thirstyCount(field);
  if (thirsty > 0) return `${plural(thirsty, "crop needs", "crops need")} water`;
  return cropFor(month) ? "All quiet" : "Frozen for Winturr";
}

export interface TodayLine {
  text: string;
  /** Where tapping the line goes. */
  to: Page;
}

/** Up to three things to do today, most useful first. */
export function todayLines(field: readonly FieldSlot[], items: readonly InventoryItem[], month: Month): TodayLine[] {
  const crop = cropFor(month);
  if (!crop) return [{ text: "The ground is frozen. Try fishing or mining.", to: "fishing" }];
  const lines: TodayLine[] = [];
  const ripe = ripeCount(field);
  if (ripe > 0) lines.push({ text: `Harvest ${plural(ripe, "ripe crop", "ripe crops")}`, to: "farm" });
  const thirsty = thirstyCount(field);
  if (thirsty > 0) lines.push({ text: `Water ${plural(thirsty, "crop", "crops")}`, to: "farm" });
  const empty = field.filter((s) => s.crop === null).length;
  if (empty > 0) {
    const seeds = items.find((i) => i.itemId === crop.seed)?.quantity ?? 0;
    lines.push(
      seeds > 0
        ? { text: `Plant ${crop.name.toLowerCase()} (you have ${plural(seeds, "seed", "seeds")})`, to: "farm" }
        : { text: `Buy ${ITEMS.find((i) => i.id === crop.seed)!.name.toLowerCase()} from Petunia`, to: "petunia" },
    );
  }
  return lines.slice(0, 3);
}
