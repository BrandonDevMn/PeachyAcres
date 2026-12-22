import type { RealMonth } from "./types";

// Shared by the News Board (through the server) and the library.

/** What each month's blessing does, in plain words (TIME-8, TIME-10). */
export const BLESSING_TEXT: Record<RealMonth, string> = {
  1: "Your energy goes up to 110 this month (normally 100).",
  2: "Your health goes up to 11 this month (normally 10).",
  3: "Fishing finds something more often this month: 60% instead of 50%.",
  4: "Foraging finds something more often this month: 60% instead of 50%.",
  5: "Mining finds something more often this month: 60% instead of 50%.",
  6: "A catch is more often the pond's own seasonal fish this month: 43% instead of 33%.",
  7: "A find in the mines is more often the seasonal jewel this month: 20% instead of 10%.",
  8: "A find in the woods is more often the seasonal discovery this month: 20% instead of 10%.",
  9: "Fewer monsters this month: 5% instead of 10% when you find nothing.",
  10: "More monsters this month: 20% instead of 10% when you find nothing. Watch out!",
  11: "Crops grow faster this month: a seed planted now starts with 1 watered day.",
  12: "Your animals are extra generous this month: milk, eggs and dog finds come 10% more often.",
};
