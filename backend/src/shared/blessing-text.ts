import { balance } from "./balance";
import type { RealMonth } from "./types";

// Shared by the News Board (through the server) and the library.

/** SKILL-4, SKILL-10: a level 1 player's chance with a Wooden tool, with a find blessing and without. */
const START = balance.skills.baseChance + 1 + balance.skills.toolBonus;
const MORE = `${START + balance.blessings.findBonus}% instead of ${START}%`;

/** What each month's blessing does, in plain words (TIME-8, TIME-10). June to October have none. */
export const BLESSING_TEXT: Partial<Record<RealMonth, string>> = {
  1: "Your energy goes up to 1,100 this month (normally 1,000).",
  2: "Your health goes up to 11 this month (normally 10).",
  3: `Fishing finds something more often this month: ${MORE}.`,
  4: `Foraging finds something more often this month: ${MORE}.`,
  5: `Mining finds something more often this month: ${MORE}.`,
  11: "Crops grow faster this month: a seed planted now starts with 1 watered day.",
  12: "Your animals are extra generous this month: milk, eggs and dog finds come 10% more often.",
};
