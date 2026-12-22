import type { RandomInt } from "./character";
import { successFrom } from "./skills";
import type { DogCoat } from "../shared/types";
import { balance } from "../shared/balance";

// Cavaliers, docs/design/dogs.md. Pure: no I/O. The names are the user's; the numbers are
// balance.animals.

/** Rule 2: a Cavalier at Daisy's. */
export const DOG_PRICE = balance.animals.cavalierPrice;
/** Rule 4: what one adventure costs. */
export const ADVENTURE_ENERGY = balance.animals.adventureEnergy;
export const COATS: readonly DogCoat[] = ["blenheim", "black-tan"];
/** Rule 4: what a dog can bring back, picked by a d3. */
export const DOG_FINDS = ["oak-wood", "stone", "trout"] as const;

export const DOG_NAMES = [
  "Biscuit", "Duchess", "Waffles", "Pippin", "Maple", "Clover", "Teddy", "Poppy", "Mabel", "Toffee",
  "Buttons", "Rosie", "Noodle", "Honey", "Pip", "Mochi", "Tilly", "Muffin", "Archie", "Bonnie",
  "Peaches", "Crumpet", "Dottie", "Pickle", "Sunny", "Truffle", "Maisie", "Cocoa", "Fudge", "Sprout",
] as const;

export const dogName = (r: RandomInt): string => DOG_NAMES[r(DOG_NAMES.length)]!;
export const isCoat = (x: unknown): x is DogCoat => (COATS as readonly unknown[]).includes(x);

/** Rule 1: bed N costs 50 Oak Wood and 50 Gold, doubling each time. */
export function bedCost(bed: number): { "oak-wood": number; gold: number } {
  const each = balance.animals.firstBedCost * 2 ** (Math.max(1, bed) - 1);
  return { "oak-wood": each, gold: each };
}

/** The lowest bed with no dog, or null when every bed has one. */
export function firstEmptyBed(beds: number, taken: readonly number[]): number | null {
  for (let bed = 1; bed <= beds; bed++) if (!taken.includes(bed)) return bed;
  return null;
}

/** DOG-4, DOG-10: an adventure's roll at the Ranching chance, then a d3 for the find; an unfed dog never finds. */
export function adventureRoll(r: RandomInt, level = 1, bonus = 0, fed = true): { d100: number; found: (typeof DOG_FINDS)[number] | null } {
  const d100 = r(100) + 1;
  return { d100, found: fed && d100 >= successFrom(level, bonus) ? DOG_FINDS[r(3)]! : null };
}
