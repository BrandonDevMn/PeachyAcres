import { balance } from "./balance";
import type { RealMonth } from "./types";

// Shared by the News Board (through the server) and the library.

/** SKILL-4: a level 1 player's chance, with a find blessing and without. */
const START = balance.skills.baseChance + 1;
const MORE = `${START + balance.blessings.findBonus}% instead of ${START}%`;

/** What each month's blessing does, in plain words (TIME-8, TIME-10). */
export const BLESSING_TEXT: Record<RealMonth, string> = {
  1: "Your energy goes up to 110 this month (normally 100).",
  2: "Your health goes up to 11 this month (normally 10).",
  3: `Fishing finds something more often this month: ${MORE}.`,
  4: `Foraging finds something more often this month: ${MORE}.`,
  5: `Mining finds something more often this month: ${MORE}.`,
  6: "From stage 3-1, a catch brings the pond's own seasonal fish more often this month: 20% instead of 10%.",
  7: "From stage 3-1, a find in the mines brings the seasonal jewel more often this month: 20% instead of 10%.",
  8: "From stage 3-1, a find in the woods brings the seasonal discovery more often this month: 20% instead of 10%.",
  9: "Fewer monsters this month: 5% instead of 10% when you find nothing.",
  10: "More monsters this month: 20% instead of 10% when you find nothing. Watch out!",
  11: "Crops grow faster this month: a seed planted now starts with 1 watered day.",
  12: "Your animals are extra generous this month: milk, eggs and dog finds come 10% more often.",
};
