import type { RandomInt } from "./character";
import { STALLS } from "./barns";
import { successFrom } from "./skills";
import { balance } from "../shared/balance";

// Livestock, docs/design/animals.md. Pure: no I/O. The numbers are balance.animals.

/** A cow costs 250 Peachies at Daisy Grazer's. */
export const COW_PRICE = balance.animals.cowPrice;
/** Filling a trough takes 1 feed and 1 energy; milking a cow takes 1 energy. */
export const FILL_FEED = balance.animals.troughFeed;
export const FILL_ENERGY = balance.animals.fillEnergy;
export const MILK_ENERGY = balance.animals.collectEnergy;
/** The lowest d100 roll that gives milk from a fed cow at Ranching level 1 (SKILL-4). */
export const MILK_FROM = successFrom(1);

/** The user's cow names; a new cow gets one at random. */
export const COW_NAMES = [
  "Buttercup", "Moo Moo", "Pudding", "Biscuit", "Mochi", "Clover", "Bessie", "Waffles", "Peaches", "Muffin",
  "Bluebell", "Marshmallow", "Milky Way", "Cookie", "Mabel", "Sprinkles", "Toffee", "Nibbles", "Pancake", "Pickles",
  "Dottie", "Butterscotch", "Truffle", "Honeybun", "Moochi", "Pebbles", "Dumpling", "Custard", "Tater Tot", "Moolinda",
] as const;

export const cowName = (randomInt: RandomInt): string => COW_NAMES[randomInt(COW_NAMES.length)]!;

/** The first open stall: lowest barn, then lowest stall; null when every stall is taken. */
export function firstOpenStall(barns: number, taken: readonly { barn: number; stall: number }[], only?: number): { barn: number; stall: number } | null {
  // The same for coops and nests (docs/design/animals.md): a building number and a slot from 1 to 4.
  for (let barn = 1; barn <= barns; barn++) {
    if (only !== undefined && barn !== only) continue;
    for (let stall = 1; stall <= STALLS; stall++) {
      if (!taken.some((t) => t.barn === barn && t.stall === stall)) return { barn, stall };
    }
  }
  return null;
}

/** A milking's (or egg's) roll: a fed animal gives on the Ranching chance plus any blessing (ANIMAL-8, TIME-8); an unfed one never does. */
export function milkRoll(randomInt: RandomInt, fed: boolean, level = 1, bonus = 0): { d100: number; milk: boolean } {
  const d100 = randomInt(100) + 1;
  return { d100, milk: fed && d100 >= successFrom(level, bonus) };
}

// Chicken coops, docs/design/animals.md: a chicken costs 100 Peachies; eggs use the same feed,
// energy, roll and Milk pail as milk.
export const CHICKEN_PRICE = balance.animals.chickenPrice;

/** The user's chicken names. */
export const CHICKEN_NAMES = [
  "Nugget", "Henrietta", "Peep", "Cluckles", "Buttercup", "Poppy", "Biscuit", "Mabel", "Dottie", "Sunny",
  "Tilly", "Clover", "Rosie", "Waffles", "Maisie", "Penny", "Ginger", "Marigold", "Chickpea", "Mochi",
  "Honeycomb", "Feather", "Pip", "Toffee", "Dumpling", "Peaches", "Sprout", "Bumble", "Custard", "Hattie",
] as const;

export const chickenName = (randomInt: RandomInt): string => CHICKEN_NAMES[randomInt(CHICKEN_NAMES.length)]!;
