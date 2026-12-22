import { balance } from "../shared/balance";
import { type Crop, cropById, growsIn } from "../shared/crops";
import type { FieldSlot, Month } from "../shared/types";
import { successFrom } from "./skills";
import type { RandomInt } from "./character";

// Farming, docs/design/farming.md. Pure: no I/O. "today" is the player's day count (docs/design/time.md).

/** Slots in each plot. */
export const FIELD_SLOTS = 10;
/** Watered days a crop needs before it is ripe. */
export const DAYS_TO_RIPEN = balance.farming.daysToRipen;

export interface SlotRow {
  slot: number;
  crop: string;
  plantedDay: number;
  wateredDays: number;
  lastWateredDay: number | null;
}

export function isSlot(slot: unknown): slot is number {
  return typeof slot === "number" && Number.isInteger(slot) && slot >= 1 && slot <= FIELD_SLOTS;
}

/** Rule 4: ripe the morning after its 10th watered day, once the day has moved on. */
export function isRipe(row: SlotRow, today: number): boolean {
  return row.wateredDays >= DAYS_TO_RIPEN && row.lastWateredDay !== null && today > row.lastWateredDay;
}

/** FARM-9: an unripe crop from another season has withered, coffee too, though it grows in the next one. */
export function hasWithered(row: SlotRow, today: number, month: Month): boolean {
  const crop = cropById(row.crop);
  return !isRipe(row, today) && (!crop || !growsIn(crop, month) || seasonOf(row.plantedDay) !== seasonOf(today));
}

/**
 * One plot as the player sees it: 10 slots numbered 1 to 10, withered crops already gone. docs/design/farming.md:
 * slots are stored numbered across plots (plot 2 holds 11 to 20), so plot 1 is today's field.
 */
export function fieldView(rows: readonly SlotRow[], today: number, month: Month, plot = 1): FieldSlot[] {
  return Array.from({ length: FIELD_SLOTS }, (_, i) => {
    const row = rows.find((r) => r.slot === storedSlot(plot, i + 1));
    if (!row || hasWithered(row, today, month)) {
      return { slot: i + 1, crop: null, wateredDays: 0, wateredToday: false, ripe: false };
    }
    return {
      slot: i + 1,
      crop: row.crop as Crop["id"],
      wateredDays: Math.min(row.wateredDays, DAYS_TO_RIPEN),
      wateredToday: row.lastWateredDay === today,
      ripe: isRipe(row, today),
    };
  });
}

/** Can this slot be watered today: growing, not ripe, not watered yet. */
export function needsWater(slot: FieldSlot): boolean {
  return slot.crop !== null && !slot.ripe && !slot.wateredToday && slot.wateredDays < DAYS_TO_RIPEN;
}

/** Rule 3: "Water all" waters the slots that need it, in slot order, as far as energy goes. */
export function waterAllPlan(field: readonly FieldSlot[], energy: number, each: number): number[] {
  const affordable = Math.max(0, Math.floor(energy / each));
  return field.filter(needsWater).slice(0, affordable).map((s) => s.slot);
}

/** Which season a day is in, counted from the first. */
const seasonOf = (day: number): number => Math.floor(day / balance.time.daysPerMonth);

export type PlantRefusal = "out_of_season" | "slot_taken" | "no_seed";

/** FARM-5, in order: a crop that grows this month, an empty slot, a seed. */
export function plantRefusal({
  crop,
  month,
  slotTaken,
  hasSeed,
}: {
  crop: Crop | null;
  month: Month;
  slotTaken: boolean;
  hasSeed: boolean;
}): PlantRefusal | null {
  if (!crop || !growsIn(crop, month)) return "out_of_season";
  if (slotTaken) return "slot_taken";
  if (!hasSeed) return "no_seed";
  return null;
}

/** Rule 6's warning: days left in this month to water a crop planted today (day count). */
export function daysLeftInMonth(today: number): number {
  return 30 - (today % 30);
}

// Plots, docs/design/farming.md. Every number is the user's (2026-12-19).

/** Plot 2's price; each plot after costs double the one before. Plot 1 is free. */
export const SECOND_PLOT_PRICE = balance.farming.secondPlotPrice;

/** Peachies for plot N: 0 for plot 1, then 250, 500, 1,000 ... (no limit). */
export function plotPrice(plot: number): number {
  return plot <= 1 ? 0 : SECOND_PLOT_PRICE * 2 ** (plot - 2);
}

/** Where a plot's slot is stored: plot 2's slot 1 is 11. */
export const storedSlot = (plot: number, slot: number): number => (plot - 1) * FIELD_SLOTS + slot;

/** A plot number the player owns (1 to owned), or false. */
export function isPlot(plot: unknown, owned: number): plot is number {
  return typeof plot === "number" && Number.isInteger(plot) && plot >= 1 && plot <= owned;
}

/** A plot's counts: ripe, needing water today, growing (planted, not ripe), empty. */
export function plotCounts(view: readonly FieldSlot[]): { ripe: number; thirsty: number; growing: number; empty: number } {
  return {
    ripe: view.filter((s) => s.ripe).length,
    thirsty: view.filter(needsWater).length,
    growing: view.filter((s) => s.crop !== null && !s.ripe).length,
    empty: view.filter((s) => s.crop === null).length,
  };
}

/**
 * docs/design/skills.md: a harvest's Farming roll. A d100 at the Farming chance (plus the Watering can's bonus) makes it abundant; then a
 * d3 decides the crops: 1 or 2 gives 1 (as usual), 3 gives 2. A miss gives 1.
 */
export function harvestRoll(randomInt: RandomInt, level = 1, bonus = 0): { d100: number; d3: number | null; crops: number } {
  const d100 = randomInt(100) + 1;
  if (d100 < successFrom(level, bonus)) return { d100, d3: null, crops: 1 };
  const d3 = randomInt(3) + 1;
  return { d100, d3, crops: d3 === balance.farming.abundantOnD3 ? balance.farming.abundantCrops : 1 };
}
