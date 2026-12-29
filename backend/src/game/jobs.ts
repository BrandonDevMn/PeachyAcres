import { balance } from "../shared/balance";
import { jobPrice } from "../shared/money";
import { TOWNSPEOPLE, type Townsperson } from "../shared/townspeople";
import type { RandomInt } from "./character";
import { MERCHANTS } from "./merchants";

// The News Board's jobs, docs/design/news-board.md. Pure: no I/O.

const J = balance.jobs;

/** NEWS-2: what jobs ask for, in turn. An Oak Wood or Trout job posted before they stopped stays until it's done or expires. */
export const JOB_ITEMS = ["wood-planks", "stone"] as const;
export type JobItem = (typeof JOB_ITEMS)[number];

/** NEWS-5: what a job pays: what a shop in town pays for the same items, and a bonus, to the nearest Peachy. */
export function jobPay(itemId: JobItem): number {
  const prices = Object.values(MERCHANTS).map((buys) => (buys as Partial<Record<string, number>>)[itemId] ?? 0);
  return jobPrice(Math.max(...prices));
}

export interface NewJob {
  /** The how-manieth job this board has posted, from 0. */
  number: number;
  person: Townsperson;
  itemId: JobItem;
  quantity: number;
  pay: number;
}

/** NEWS-3: the jobs that fill the board, after `posted` earlier ones, with `open` still on it. */
export function newJobs(posted: number, open: number, randomInt: RandomInt): NewJob[] {
  return Array.from({ length: Math.max(0, J.onBoard - open) }, (_, i) => {
    const number = posted + i;
    const itemId = JOB_ITEMS[number % JOB_ITEMS.length]!;
    return { number, person: TOWNSPEOPLE[randomInt(TOWNSPEOPLE.length)]!, itemId, quantity: J.quantity, pay: jobPay(itemId) };
  });
}

/** NEWS-4: a job posted on this day or earlier is gone. */
export const lastExpiredDay = (today: number) => today - J.lastsDays;

/** NEWS-4: days left, today included: all of them on the day it's posted, 1 on its last. */
export const daysLeft = (postedDay: number, today: number) => postedDay + J.lastsDays - today;
