import type { Food } from "../shared/food";
import type { PlayerStats } from "../shared/types";

// Eating, docs/design/kitchen.md (COOK-4). Pure: no I/O.

/** What a food really adds: never past a maximum. */
export const gainOf = (food: Food, stats: PlayerStats): Food => ({
  health: Math.min(food.health, stats.health.max - stats.health.current),
  energy: Math.min(food.energy, stats.energy.max - stats.energy.current),
});
