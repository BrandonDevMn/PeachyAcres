import type { RandomInt } from "./character";
import { STALLS } from "./barns";

// Livestock, docs/specs/048-livestock.md. Pure: no I/O. Every rule is the user's (2026-12-19).

/** A cow costs 250 Gold at Daisy McMoo's. */
export const COW_PRICE = 250;
/** Filling a trough takes 1 feed and 1 energy; milking a cow takes 1 energy. */
export const FILL_FEED = 1;
export const FILL_ENERGY = 1;
export const MILK_ENERGY = 1;
/** The lowest d100 roll that gives milk from a fed cow (51 to 100: half the time). */
export const MILK_FROM = 51;

/** The user's cow names; a new cow gets one at random. */
export const COW_NAMES = [
  "Buttercup", "Moo Moo", "Pudding", "Biscuit", "Mochi", "Clover", "Bessie", "Waffles", "Peaches", "Muffin",
  "Bluebell", "Marshmallow", "Milky Way", "Cookie", "Mabel", "Sprinkles", "Toffee", "Nibbles", "Pancake", "Pickles",
  "Dottie", "Butterscotch", "Truffle", "Honeybun", "Moochi", "Pebbles", "Dumpling", "Custard", "Tater Tot", "Moolinda",
] as const;

export const cowName = (randomInt: RandomInt): string => COW_NAMES[randomInt(COW_NAMES.length)]!;

/** The first open stall: lowest barn, then lowest stall; null when every stall is taken. */
export function firstOpenStall(barns: number, taken: readonly { barn: number; stall: number }[], only?: number): { barn: number; stall: number } | null {
  for (let barn = 1; barn <= barns; barn++) {
    if (only !== undefined && barn !== only) continue;
    for (let stall = 1; stall <= STALLS; stall++) {
      if (!taken.some((t) => t.barn === barn && t.stall === stall)) return { barn, stall };
    }
  }
  return null;
}

/** A milking's roll: a fed cow gives milk on 51 or more; an unfed cow never does. */
export function milkRoll(randomInt: RandomInt, fed: boolean): { d100: number; milk: boolean } {
  const d100 = randomInt(100) + 1;
  return { d100, milk: fed && d100 >= MILK_FROM };
}
