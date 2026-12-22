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
  kind: "ripe" | "job" | "season";
  /** The player's day count it falls on. */
  dayCount: number;
  icon: string;
  text: string;
}

/** FARM-7: days until a growing crop is ripe when it's watered every day from today; 0 when it's ripe. */
export function daysToRipe(slot: FieldSlot): number {
  if (slot.ripe) return 0;
  return balance.farming.daysToRipen - slot.wateredDays + (slot.wateredToday ? 1 : 0);
}

/** CAL-3 to CAL-5: everything coming up, soonest first, and the crops that will wither (CAL-4). */
export function comingUp(date: GameDate, slots: readonly FieldSlot[], jobs: readonly TownJob[]): { events: CalendarEvent[]; tooLate: string[] } {
  const lastDay = date.dayCount + DAYS - date.day;
  const ripe = new Map<string, { crop: string; dayCount: number; n: number }>();
  const late = new Map<string, number>();
  for (const slot of slots) {
    if (!slot.crop) continue;
    const dayCount = date.dayCount + daysToRipe(slot);
    // FARM-9: a crop last watered on the season's last day is ripe the next morning; any later withers.
    if (dayCount > lastDay + 1) {
      late.set(slot.crop, (late.get(slot.crop) ?? 0) + 1);
      continue;
    }
    const key = `${slot.crop}-${dayCount}`;
    const group = ripe.get(key) ?? { crop: slot.crop, dayCount, n: 0 };
    group.n += 1;
    ripe.set(key, group);
  }
  const nextMonth = dateFromDayCount(lastDay + 1).month;
  const nameOf = (crop: string) => itemName(crop as ItemId); // a crop's item has its id
  const events: CalendarEvent[] = [
    ...[...ripe.values()].map(({ crop, dayCount, n }) => ({
      kind: "ripe" as const,
      dayCount,
      icon: fieldIcon(`${crop}-ripe` as FieldIcon),
      text: `${nameOf(crop)} ×${n} ${dayCount === date.dayCount ? "ready to harvest" : "ripe"}`,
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
      text: `Last day of ${MONTH_NAMES[date.month]}. Tomorrow is ${MONTH_NAMES[nextMonth]}: new places open and stages start again.`,
    },
  ];
  events.sort((a, b) => a.dayCount - b.dayCount);
  return {
    events,
    tooLate: [...late].map(([crop, n]) => `${nameOf(crop)} ×${n} won't ripen before ${MONTH_NAMES[nextMonth]}, even watered every day.`),
  };
}
