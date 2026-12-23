import { balance } from "./balance";

// Money, docs/design/items.md (ITEM-6). Its id is still "gold": every farm's money is saved under it, and
// old pages read it. Only the words are Peachies.

/** "1 Peachy", "2 Peachies", "1,000 Peachies". */
export const peachies = (n: number): string => `${n.toLocaleString("en-US")} ${peachyWord(n)}`;

/** The word alone, for where the number is said another way ("3 more Peachies"). */
export const peachyWord = (n: number): string => (n === 1 ? "Peachy" : "Peachies");

/** NEWS-5: what a job pays, from what a shop pays for one: its bonus on top, to the nearest Peachy. */
export const jobPrice = (each: number): number => Math.round((each * balance.jobs.quantity * (100 + balance.jobs.bonusPercent)) / 100);
