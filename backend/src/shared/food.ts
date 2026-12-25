import { balance } from "./balance";
import type { PlayerStats } from "./types";

// Food, docs/design/kitchen.md (COOK-4). The numbers are balance.food.

export interface Food {
  health: number;
  energy: number;
}

/** What eating one gives, or null for anything that isn't food. */
export const foodInfo = (id: unknown): Food | null => (typeof id === "string" && Object.hasOwn(balance.food, id) ? balance.food[id as keyof typeof balance.food] : null);

/** COOK-7: food you drink, in words. */
export const isDrink = (id: unknown): boolean => id === "coffee" || id === "milk" || id === "health-potion";

/** COOK-5: why eating this now would add nothing, or null when it would. */
export function noUse(food: Food, stats: PlayerStats): string | null {
  const health = stats.health.current < stats.health.max;
  const energy = stats.energy.current < stats.energy.max;
  if ((food.health > 0 && health) || (food.energy > 0 && energy)) return null;
  if (food.energy === 0) return "Your health is full."; // ALCH-4
  return health ? "Your energy is full." : "You're full.";
}
