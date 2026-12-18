import { FARM_ICONS, type FarmIconId } from "../shared/farm-icons";
import type { RandomInt } from "./character";

// Farm names and icons, docs/specs/004-farm-setup.md. Pure functions, no I/O.
// Change the spec before changing these lists.

export const FARM_WORDS = [
  "Apple", "Aspen", "Birch", "Bramble", "Briar", "Bumble", "Buttercup", "Cedar", "Chestnut", "Clover",
  "Copper", "Cricket", "Daisy", "Dandelion", "Driftwood", "Elder", "Fern", "Fiddle", "Foxglove", "Golden",
  "Hazel", "Heather", "Honey", "Ivy", "Juniper", "Lavender", "Linden", "Maple", "Marigold", "Meadowlark",
  "Mulberry", "Moonbeam", "Moss", "Nettle", "Oak", "Pebble", "Pine", "Poppy", "Primrose", "Pumpkin",
  "Quail", "Rain", "River", "Rose", "Rowan", "Saffron", "Sage", "Sparrow", "Starling", "Stone",
  "Sun", "Sunflower", "Thistle", "Thyme", "Tumble", "Velvet", "Willow", "Windmill", "Wren", "Yarrow",
] as const;

export const PLACE_WORDS = ["Farm", "Ranch", "Acres", "Homestead", "Gardens", "Fields", "Hollow", "Grove"] as const;

export const FARM_ICON_IDS: readonly FarmIconId[] = FARM_ICONS.map((icon) => icon.id);

/** A farm name in the spec's format: one word, a space, one place word, e.g. "Bramble Farm". */
export function makeFarmName(randomInt: RandomInt): string {
  return `${FARM_WORDS[randomInt(FARM_WORDS.length)]!} ${PLACE_WORDS[randomInt(PLACE_WORDS.length)]!}`;
}

/** True only for names the server could have made. */
export function isValidFarmName(name: string): boolean {
  const parts = name.split(" ");
  if (parts.length !== 2) return false;
  const [word, place] = parts;
  return (FARM_WORDS as readonly string[]).includes(word!) && (PLACE_WORDS as readonly string[]).includes(place!);
}

export function isFarmIconId(id: unknown): id is FarmIconId {
  return typeof id === "string" && (FARM_ICON_IDS as readonly string[]).includes(id);
}
