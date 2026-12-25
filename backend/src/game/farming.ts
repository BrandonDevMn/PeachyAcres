import { balance } from "../shared/balance";
import { type Crop, growsIn } from "../shared/crops";
import type { FieldSlot, Month } from "../shared/types";
import { successFrom } from "./skills";
import type { RandomInt } from "./character";

// Farming, docs/design/farming.md. Pure: no I/O. "today" is the player's day count (docs/design/time.md).

/** Slots in each plot. */
export const FIELD_SLOTS = 10;
/** FARM-7: watered days before a seed has sprouted. */
export const DAYS_TO_SPROUT = balance.farming.daysToSprout;

export interface SlotRow {
  slot: number;
  crop: string;
  plantedDay: number;
  wateredDays: number;
  lastWateredDay: number | null;
  /** The day it last gave a fruit. */
  fruitDay?: number | null;
}

export function isSlot(slot: unknown): slot is number {
  return typeof slot === "number" && Number.isInteger(slot) && slot >= 1 && slot <= FIELD_SLOTS;
}

/**
 * FARM-8: whether watering this plant today rolls for its fruit: yesterday it had sprouted already, and was watered. Crops from when they
 * ripened once count the same (FARM-13).
 */
export function mayBear(row: SlotRow, today: number): boolean {
  return row.wateredDays > DAYS_TO_SPROUT && row.lastWateredDay === today - 1;
}

/**
 * One plot as the player sees it: 10 slots numbered 1 to 10. docs/design/farming.md:
 * slots are stored numbered across plots (plot 2 holds 11 to 20), so plot 1 is today's field.
 */
export function fieldView(rows: readonly SlotRow[], today: number, plot = 1): FieldSlot[] {
  return Array.from({ length: FIELD_SLOTS }, (_, i) => {
    const row = rows.find((r) => r.slot === storedSlot(plot, i + 1));
    if (!row) {
      return { slot: i + 1, crop: null, wateredDays: 0, wateredToday: false, ripe: false };
    }
    return {
      slot: i + 1,
      crop: row.crop as Crop["id"],
      wateredDays: Math.min(row.wateredDays, DAYS_TO_SPROUT),
      wateredToday: row.lastWateredDay === today,
      ripe: false,
      sprouted: row.wateredDays >= DAYS_TO_SPROUT,
      mayBear: mayBear(row, today),
      fruited: row.fruitDay === today,
    };
  });
}

/** FARM-6: can this slot be watered today: planted, and not watered yet. */
export function needsWater(slot: FieldSlot): boolean {
  return slot.crop !== null && !slot.wateredToday;
}

/** Rule 3: "Water all" waters the slots that need it, in slot order, as far as energy goes. */
export function waterAllPlan(field: readonly FieldSlot[], energy: number, each: number): number[] {
  const affordable = Math.max(0, Math.floor(energy / each));
  return field.filter(needsWater).slice(0, affordable).map((s) => s.slot);
}

export type PlantRefusal = "out_of_season" | "too_late" | "slot_taken" | "no_seed";

/** FARM-12: whether it's too late in the season to plant. */
export const tooLate = (day: number): boolean => day > balance.farming.lastPlantingDay;

/** FARM-5, in order: a crop that grows this month, in time, an empty slot, a seed. */
export function plantRefusal({
  crop,
  month,
  day,
  slotTaken,
  hasSeed,
}: {
  crop: Crop | null;
  month: Month;
  /** Of the season, 1 to 30. */
  day: number;
  slotTaken: boolean;
  hasSeed: boolean;
}): PlantRefusal | null {
  if (!crop || !growsIn(crop, month)) return "out_of_season";
  if (tooLate(day)) return "too_late";
  if (slotTaken) return "slot_taken";
  if (!hasSeed) return "no_seed";
  return null;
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

/** A plot's counts: needing water today, growing (planted), empty; `ripe` is always 0, for older pages. */
export function plotCounts(view: readonly FieldSlot[]): { ripe: number; thirsty: number; growing: number; empty: number } {
  return {
    ripe: view.filter((s) => s.ripe).length,
    thirsty: view.filter(needsWater).length,
    growing: view.filter((s) => s.crop !== null && !s.ripe).length,
    empty: view.filter((s) => s.crop === null).length,
  };
}

/** FARM-8: a plant's roll for its fruit: a d100 at the Farming chance (SKILL-4), plus the Watering can's bonus. */
export const bearsFruit = (randomInt: RandomInt, level: number, bonus: number): boolean => randomInt(100) + 1 >= successFrom(level, bonus);
