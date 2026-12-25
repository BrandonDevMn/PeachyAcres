import { balance } from "@shared/balance";
import { type ItemId, itemName } from "@shared/items";
import type { FieldSlot, GameDate, TownJob } from "@shared/types";
import { MONTH_NAMES, dateFromDayCount } from "./calendar";
import { type FieldIcon, fieldIcon, menuIcon, monthIcon } from "./icons";
import { personName } from "./townspeople";

// What the Calendar page marks, docs/ux/calendar.md. Only worked out for showing, from what the server
// already said about the field, the jobs and the date.

export const DAYS = balance.time.daysPerMonth;

export interface CalendarEvent {
  kind: "fruit" | "job" | "season";
  /** The player's day count it falls on. */
  dayCount: number;
  icon: string;
  text: string;
}

/** FARM-7, FARM-8: days until a seed that hasn't sprouted may give its first fruit, watered every day from today. */
export function daysToFruit(slot: FieldSlot): number {
  return balance.farming.daysToSprout + 1 - slot.wateredDays + (slot.wateredToday ? 1 : 0);
}

/** CAL-3, CAL-5: everything coming up, soonest first. */
export function comingUp(date: GameDate, slots: readonly FieldSlot[], jobs: readonly TownJob[]): CalendarEvent[] {
  const lastDay = date.dayCount + DAYS - date.day;
  const first = new Map<string, { crop: string; dayCount: number; n: number }>();
  for (const slot of slots) {
    if (!slot.crop || slot.sprouted) continue;
    const dayCount = date.dayCount + daysToFruit(slot);
    if (dayCount > lastDay) continue; // FARM-9: it dies first
    const key = `${slot.crop}-${dayCount}`;
    const group = first.get(key) ?? { crop: slot.crop, dayCount, n: 0 };
    group.n += 1;
    first.set(key, group);
  }
  const nextMonth = dateFromDayCount(lastDay + 1).month;
  const nameOf = (crop: string) => itemName(crop as ItemId); // a crop's item has its id
  const events: CalendarEvent[] = [
    ...[...first.values()].map(({ crop, dayCount, n }) => ({
      kind: "fruit" as const,
      dayCount,
      icon: fieldIcon(`${crop}-ripe` as FieldIcon),
      text: `${nameOf(crop)} ×${n} may give ${n === 1 ? "its" : "their"} first fruit`,
    })),
    ...jobs.map((job) => ({
      kind: "job" as const,
      dayCount: date.dayCount + job.daysLeft - 1,
      icon: menuIcon("news-board"),
      text: `Last day for ${personName(job.person)}'s job: ${job.quantity} ${itemName(job.itemId)}`,
    })),
    {
      kind: "season" as const,
      dayCount: lastDay,
      icon: monthIcon(nextMonth),
      text: `Last day of ${MONTH_NAMES[date.month]}. Tomorrow is ${MONTH_NAMES[nextMonth]}.${slots.some((s) => s.crop) ? " Your plants die tonight." : ""}`,
    },
  ];
  return events.sort((a, b) => a.dayCount - b.dayCount);
}
