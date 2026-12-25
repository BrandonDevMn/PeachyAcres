import { balance } from "./balance";
import type { ItemId } from "./items";
import type { Month } from "./types";

// Every fish, docs/design/fishing.md (FISH-3) and aquarium.md (AQUA-3): the Bag's Fish category, and what can go in the
// aquarium. A new fish goes in items.ts, icons.ts and its set here; Gill pays by rarity (balance.ts).
// Its picture is a side view facing right (docs/ux/art.md).

/** FISH-3: commonest first. */
export const RARITIES = ["common", "uncommon", "rare", "epic", "legendary", "mythic"] as const;
export type Rarity = (typeof RARITIES)[number];

/** FISH-4: the rarities a Fortune rune makes likelier. */
const FORTUNATE: readonly Rarity[] = ["rare", "epic", "legendary", "mythic"];
/** FISH-3, FISH-4: out of 100 catches, how many are of each: with Fortune the rare ones `rareTimes` as many, and Common the rest. Three decimals at most. */
export function rarityOdds(rareTimes = 1): Record<Rarity, number> {
  const odds: Record<Rarity, number> = { ...balance.fishing.rarityOdds };
  for (const r of FORTUNATE) odds[r] = Math.round(odds[r] * rareTimes * 1000) / 1000;
  odds.common = Math.round((100 - RARITIES.reduce((sum, r) => sum + (r === "common" ? 0 : odds[r]), 0)) * 1000) / 1000;
  return odds;
}

/** FISH-6: the sets, Core first, then each season's by the season's id. The names are Claude's, at the user's request. */
export const FISH_SETS = {
  core: {
    common: ["trout", "puddle-perch", "mudpie-minnow", "pebble-dace", "acorn-chub", "button-bluegill"],
    uncommon: ["clover-carp", "buttermilk-catfish", "gingham-gourami", "teapot-puffer", "dandelion-darter"],
    rare: ["honeycomb-bream", "bluebell-betta", "quilted-discus", "rosehip-arowana"],
    epic: ["thunder-pike", "lanternfin", "stained-glass-angelfish"],
    legendary: ["golden-peach-koi", "moonlit-sturgeon"],
    mythic: ["starfall-dragonfish"],
  },
  sprong: {
    common: ["raindrop-minnow", "ladybug-chub", "mossback-loach", "robin-dace", "puddlejump-goby", "seedling-shiner"],
    uncommon: ["tulip-tetra", "butterfly-barb", "umbrella-puffer", "bumblebee-loach", "eggshell-gourami"],
    rare: ["bloom-bass", "cherry-blossom-fantail", "wisteria-guppy", "rainbow-needlefish"],
    epic: ["peacock-killifish", "maypole-oarfish", "hummingbird-swordfish"],
    legendary: ["rosewing-swallowtail", "verdant-paddlefish"],
    mythic: ["blossomtide-leviathan"],
  },
  soomer: {
    common: ["sandcastle-goby", "lemonade-minnow", "seashell-dace", "watermelon-sunfish", "popsicle-tetra", "beachball-chub"],
    uncommon: ["pineapple-puffer", "cabana-angelfish", "coconut-snapper", "firefly-tetra", "hibiscus-wrasse"],
    rare: ["sunburn-trout", "mango-tang", "tiki-triggerfish", "lagoon-parrotfish"],
    epic: ["tidal-marlin", "solar-flare-lionfish", "volcano-grouper"],
    legendary: ["treasure-chest-boxfish", "summer-storm-sailfish"],
    mythic: ["sunfire-phoenixfish"],
  },
  fumble: {
    common: ["maple-leaf-minnow", "harvest-haddock", "chestnut-carp", "scarecrow-shiner", "cranberry-chub", "cornhusk-pickerel"],
    uncommon: ["candy-corn-tetra", "plaid-bass", "mushroom-puffer", "apple-cider-cichlid", "squirreltail-catfish"],
    rare: ["pumpkin-perch", "turkeytail-gurnard", "raven-gar", "amber-arapaima"],
    epic: ["bonfire-salmon", "haunted-anglerfish", "harvest-moonfish"],
    legendary: ["cornucopia-koi", "phantom-coelacanth"],
    mythic: ["everember-wyrmfish"],
  },
  winturr: {
    common: ["snowflake-minnow", "mitten-chub", "icicle-smelt", "pinecone-dace", "cocoa-cod", "evergreen-perch"],
    uncommon: ["candy-cane-killifish", "gingerbread-bream", "sweater-bass", "penguin-puffer", "mistletoe-tetra"],
    rare: ["frostbite-flounder", "silver-bell-angelfish", "nutcracker-triggerfish", "hollyberry-fantail"],
    epic: ["glacier-narwhalfish", "chandelier-seadragon", "blizzard-barracuda"],
    legendary: ["north-star-swordfish", "snow-queen-arowana"],
    mythic: ["aurora-ray"],
  },
} as const satisfies Record<"core" | Month, Record<Rarity, readonly ItemId[]>>;
export type FishSet = keyof typeof FISH_SETS;
export const FISH_SET_IDS = Object.keys(FISH_SETS) as FishSet[];
export type FishId = (typeof FISH_SETS)[FishSet][Rarity][number];

/** Every fish of a rarity, in the pond now or not. */
export const FISH_BY_RARITY = Object.fromEntries(RARITIES.map((r) => [r, FISH_SET_IDS.flatMap((set) => FISH_SETS[set][r] as readonly FishId[])])) as Record<Rarity, FishId[]>;
export const FISH: readonly FishId[] = RARITIES.flatMap((r) => FISH_BY_RARITY[r]);

/** FISH-2, FISH-9: what a catch of a rarity can be in a season, each as likely as the others: Core's and the season's. */
export const fishBiting = (rarity: Rarity, season: Month): readonly FishId[] => [...FISH_SETS.core[rarity], ...FISH_SETS[season][rarity]];

export const isFish = (id: unknown): id is FishId => (FISH as readonly unknown[]).includes(id);

/** A fish's rarity, or null for anything that isn't one. */
export const rarityOf = (id: unknown): Rarity | null => RARITIES.find((r) => (FISH_BY_RARITY[r] as readonly unknown[]).includes(id)) ?? null;

/** FISH-6: the set a fish is in, or null for anything that isn't one. */
export const setOf = (id: unknown): FishSet | null => FISH_SET_IDS.find((set) => RARITIES.some((r) => (FISH_SETS[set][r] as readonly unknown[]).includes(id))) ?? null;

/**
 * FISH-11: every fish's place in the Fishe-dex, 001 and on: set by set, each from Common to Mythic (the user's choice, 2026-12-24).
 * Players know them by these: never move one again, and put a new fish on the end, whatever its set.
 */
export const FISHE_DEX = [
  // Core, 001 to 021
  "trout", "puddle-perch", "mudpie-minnow", "pebble-dace", "acorn-chub", "button-bluegill",
  "clover-carp", "buttermilk-catfish", "gingham-gourami", "teapot-puffer", "dandelion-darter", "honeycomb-bream",
  "bluebell-betta", "quilted-discus", "rosehip-arowana", "thunder-pike", "lanternfin", "stained-glass-angelfish",
  "golden-peach-koi", "moonlit-sturgeon", "starfall-dragonfish",
  // Spring, 022 to 042
  "raindrop-minnow", "ladybug-chub", "mossback-loach", "robin-dace", "puddlejump-goby", "seedling-shiner",
  "tulip-tetra", "butterfly-barb", "umbrella-puffer", "bumblebee-loach", "eggshell-gourami", "bloom-bass",
  "cherry-blossom-fantail", "wisteria-guppy", "rainbow-needlefish", "peacock-killifish", "maypole-oarfish", "hummingbird-swordfish",
  "rosewing-swallowtail", "verdant-paddlefish", "blossomtide-leviathan",
  // Summer, 043 to 063
  "sandcastle-goby", "lemonade-minnow", "seashell-dace", "watermelon-sunfish", "popsicle-tetra", "beachball-chub",
  "pineapple-puffer", "cabana-angelfish", "coconut-snapper", "firefly-tetra", "hibiscus-wrasse", "sunburn-trout",
  "mango-tang", "tiki-triggerfish", "lagoon-parrotfish", "tidal-marlin", "solar-flare-lionfish", "volcano-grouper",
  "treasure-chest-boxfish", "summer-storm-sailfish", "sunfire-phoenixfish",
  // Fall, 064 to 084
  "maple-leaf-minnow", "harvest-haddock", "chestnut-carp", "scarecrow-shiner", "cranberry-chub", "cornhusk-pickerel",
  "candy-corn-tetra", "plaid-bass", "mushroom-puffer", "apple-cider-cichlid", "squirreltail-catfish", "pumpkin-perch",
  "turkeytail-gurnard", "raven-gar", "amber-arapaima", "bonfire-salmon", "haunted-anglerfish", "harvest-moonfish",
  "cornucopia-koi", "phantom-coelacanth", "everember-wyrmfish",
  // Winter, 085 to 105
  "snowflake-minnow", "mitten-chub", "icicle-smelt", "pinecone-dace", "cocoa-cod", "evergreen-perch",
  "candy-cane-killifish", "gingerbread-bream", "sweater-bass", "penguin-puffer", "mistletoe-tetra", "frostbite-flounder",
  "silver-bell-angelfish", "nutcracker-triggerfish", "hollyberry-fantail", "glacier-narwhalfish", "chandelier-seadragon", "blizzard-barracuda",
  "north-star-swordfish", "snow-queen-arowana", "aurora-ray",
] as const satisfies readonly FishId[];
/** 1 to however many there are. */
export const fishNumber = (id: FishId): number => (FISHE_DEX as readonly FishId[]).indexOf(id) + 1;
/** "042". */
export const numberText = (id: FishId): string => String(fishNumber(id)).padStart(3, "0");
