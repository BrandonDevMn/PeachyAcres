import { balance } from "./balance";

// Food, docs/design/kitchen.md (COOK-4). The numbers are balance.food.

export interface Food {
  health: number;
  energy: number;
}

/** What eating one gives, or null for anything that isn't food. */
export const foodInfo = (id: unknown): Food | null => (typeof id === "string" && Object.hasOwn(balance.food, id) ? balance.food[id as keyof typeof balance.food] : null);
