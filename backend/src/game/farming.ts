import { type Crop, cropById, cropFor } from "../shared/crops";
import type { FieldSlot, Month } from "../shared/types";

// Farming, docs/specs/029-farming.md. Pure: no I/O. "today" is the player's day count (spec 019).

/** Slots in the one plot every player has. */
export const FIELD_SLOTS = 10;
/** Watered days a crop needs before it is ripe. */
export const DAYS_TO_RIPEN = 10;
/** Energy to water one slot. */
export const WATER_ENERGY = 1;

export interface SlotRow {
  slot: number;
  crop: string;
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

/** Rule 6: an unripe crop of another season has withered. */
export function hasWithered(row: SlotRow, today: number, month: Month): boolean {
  const crop = cropById(row.crop);
  return !isRipe(row, today) && (!crop || crop.month !== month);
}

/** The field as the player sees it: 10 slots, withered crops already gone. */
export function fieldView(rows: readonly SlotRow[], today: number, month: Month): FieldSlot[] {
  return Array.from({ length: FIELD_SLOTS }, (_, i) => {
    const row = rows.find((r) => r.slot === i + 1);
    if (!row || hasWithered(row, today, month)) {
      return { slot: i + 1, crop: null, wateredDays: 0, wateredToday: false, ripe: false };
    }
    return {
      slot: row.slot,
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
export function waterAllPlan(field: readonly FieldSlot[], energy: number): number[] {
  const affordable = Math.max(0, Math.floor(energy / WATER_ENERGY));
  return field.filter(needsWater).slice(0, affordable).map((s) => s.slot);
}

export type PlantRefusal = "out_of_season" | "slot_taken" | "no_seed";

/** Rule 2, in order: a crop for this month, an empty slot, a seed. */
export function plantRefusal({
  month,
  slotTaken,
  hasSeed,
}: {
  month: Month;
  slotTaken: boolean;
  hasSeed: boolean;
}): PlantRefusal | null {
  if (!cropFor(month)) return "out_of_season";
  if (slotTaken) return "slot_taken";
  if (!hasSeed) return "no_seed";
  return null;
}

/** Rule 6's warning: days left in this month to water a crop planted today (day count). */
export function daysLeftInMonth(today: number): number {
  return 30 - (today % 30);
}
