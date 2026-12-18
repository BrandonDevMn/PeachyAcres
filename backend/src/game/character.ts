// Character names and icons, docs/specs/003-character-creation.md. Pure functions, no I/O.
// Change the spec before changing these lists.

export const ADJECTIVES = [
  "Amber", "Breezy", "Bright", "Calm", "Clever", "Cozy", "Crisp", "Dapper", "Dewy", "Fancy",
  "Fuzzy", "Gentle", "Golden", "Happy", "Humble", "Jolly", "Kind", "Lucky", "Mellow", "Merry",
  "Misty", "Mossy", "Nimble", "Peachy", "Plucky", "Quiet", "Rosy", "Rustic", "Sleepy", "Snappy",
  "Sparkly", "Speedy", "Starry", "Sunny", "Sweet", "Tidy", "Velvet", "Witty", "Zesty", "Brave",
] as const;

export const NOUNS = [
  "Acorn", "Badger", "Barley", "Basil", "Bee", "Berry", "Biscuit", "Bramble", "Calf", "Clover",
  "Daisy", "Duckling", "Fern", "Finch", "Goose", "Hazel", "Hedgehog", "Juniper", "Lamb", "Lantern",
  "Maple", "Meadow", "Muffin", "Orchard", "Otter", "Peach", "Pebble", "Plum", "Pony", "Pumpkin",
  "Rabbit", "Radish", "Robin", "Sage", "Sparrow", "Sprout", "Thistle", "Tulip", "Turnip", "Willow",
] as const;

export const MAX_NUMBER = 999;

import { ICON_IDS, type IconId } from "../shared/icons";

export { ICON_IDS, type IconId };

/** A random whole number from 0 up to (not including) max. Tests pass their own. */
export type RandomInt = (max: number) => number;

/** A name in the spec's format: adjective + noun + 1..999, for example "SunnyPeach42". */
export function makeName(randomInt: RandomInt): string {
  const adjective = ADJECTIVES[randomInt(ADJECTIVES.length)]!;
  const noun = NOUNS[randomInt(NOUNS.length)]!;
  const number = randomInt(MAX_NUMBER) + 1;
  return `${adjective}${noun}${number}`;
}

const SHAPE = /^([A-Z][a-z]+)([A-Z][a-z]+)([1-9][0-9]{0,2})$/;

/** True only for names the server could have made: right shape, listed words, 1..999. */
export function isValidName(name: string): boolean {
  const match = SHAPE.exec(name);
  if (!match) return false;
  const [, adjective, noun] = match;
  return (ADJECTIVES as readonly string[]).includes(adjective!) && (NOUNS as readonly string[]).includes(noun!);
}

/** Names are unique ignoring upper and lower case. */
export function nameKey(name: string): string {
  return name.toLowerCase();
}

export function isIconId(id: unknown): id is IconId {
  return typeof id === "string" && (ICON_IDS as readonly string[]).includes(id);
}
