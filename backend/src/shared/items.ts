// Items, docs/design/items.md. Shared with the frontend, which shows /items/<id>.png and the
// name. The tools come in tiers (shared/tools.ts). List order is the order the inventory shows them in.

import { CLOTHES } from "./avatar";
import { peachyWord } from "./money";

export const ITEMS = [
  { id: "gold", name: "Peachies" },
  { id: "fishing-pole", name: "Trusty Fishing pole" },
  { id: "stone-fishing-pole", name: "Stone Fishing pole" },
  { id: "copper-fishing-pole", name: "Copper Fishing pole" },
  { id: "iron-fishing-pole", name: "Iron Fishing pole" },
  { id: "gold-fishing-pole", name: "Gold Fishing pole" },
  { id: "diamond-fishing-pole", name: "Diamond Fishing pole" },
  { id: "darksteel-fishing-pole", name: "Darksteel Fishing pole" },
  { id: "mythreal-fishing-pole", name: "Mythreal Fishing pole" },
  { id: "adamantine-fishing-pole", name: "Adamantine Fishing pole" },
  { id: "necronium-fishing-pole", name: "Necronium Fishing pole" },
  // Caught at the pond, docs/design/fishing.md, commonest first (shared/fish.ts has their rarities and sets).
  { id: "trout", name: "Trout" },
  { id: "puddle-perch", name: "Puddle Perch" },
  { id: "mudpie-minnow", name: "Mudpie Minnow" },
  { id: "pebble-dace", name: "Pebble Dace" },
  { id: "acorn-chub", name: "Acorn Chub" },
  { id: "button-bluegill", name: "Button Bluegill" },
  { id: "raindrop-minnow", name: "Raindrop Minnow" },
  { id: "ladybug-chub", name: "Ladybug Chub" },
  { id: "mossback-loach", name: "Mossback Loach" },
  { id: "robin-dace", name: "Robin Dace" },
  { id: "puddlejump-goby", name: "Puddlejump Goby" },
  { id: "seedling-shiner", name: "Seedling Shiner" },
  { id: "sandcastle-goby", name: "Sandcastle Goby" },
  { id: "lemonade-minnow", name: "Lemonade Minnow" },
  { id: "seashell-dace", name: "Seashell Dace" },
  { id: "watermelon-sunfish", name: "Watermelon Sunfish" },
  { id: "popsicle-tetra", name: "Popsicle Tetra" },
  { id: "beachball-chub", name: "Beachball Chub" },
  { id: "maple-leaf-minnow", name: "Maple Leaf Minnow" },
  { id: "harvest-haddock", name: "Harvest Haddock" },
  { id: "chestnut-carp", name: "Chestnut Carp" },
  { id: "scarecrow-shiner", name: "Scarecrow Shiner" },
  { id: "cranberry-chub", name: "Cranberry Chub" },
  { id: "cornhusk-pickerel", name: "Cornhusk Pickerel" },
  { id: "snowflake-minnow", name: "Snowflake Minnow" },
  { id: "mitten-chub", name: "Mitten Chub" },
  { id: "icicle-smelt", name: "Icicle Smelt" },
  { id: "pinecone-dace", name: "Pinecone Dace" },
  { id: "cocoa-cod", name: "Cocoa Cod" },
  { id: "evergreen-perch", name: "Evergreen Perch" },
  { id: "clover-carp", name: "Clover Carp" },
  { id: "buttermilk-catfish", name: "Buttermilk Catfish" },
  { id: "gingham-gourami", name: "Gingham Gourami" },
  { id: "teapot-puffer", name: "Teapot Puffer" },
  { id: "dandelion-darter", name: "Dandelion Darter" },
  { id: "tulip-tetra", name: "Tulip Tetra" },
  { id: "butterfly-barb", name: "Butterfly Barb" },
  { id: "umbrella-puffer", name: "Umbrella Puffer" },
  { id: "bumblebee-loach", name: "Bumblebee Loach" },
  { id: "eggshell-gourami", name: "Eggshell Gourami" },
  { id: "pineapple-puffer", name: "Pineapple Puffer" },
  { id: "cabana-angelfish", name: "Cabana Angelfish" },
  { id: "coconut-snapper", name: "Coconut Snapper" },
  { id: "firefly-tetra", name: "Firefly Tetra" },
  { id: "hibiscus-wrasse", name: "Hibiscus Wrasse" },
  { id: "candy-corn-tetra", name: "Candy Corn Tetra" },
  { id: "plaid-bass", name: "Plaid Bass" },
  { id: "mushroom-puffer", name: "Mushroom Puffer" },
  { id: "apple-cider-cichlid", name: "Apple Cider Cichlid" },
  { id: "squirreltail-catfish", name: "Squirreltail Catfish" },
  { id: "candy-cane-killifish", name: "Candy Cane Killifish" },
  { id: "gingerbread-bream", name: "Gingerbread Bream" },
  { id: "sweater-bass", name: "Sweater Bass" },
  { id: "penguin-puffer", name: "Penguin Puffer" },
  { id: "mistletoe-tetra", name: "Mistletoe Tetra" },
  { id: "honeycomb-bream", name: "Honeycomb Bream" },
  { id: "bluebell-betta", name: "Bluebell Betta" },
  { id: "quilted-discus", name: "Quilted Discus" },
  { id: "rosehip-arowana", name: "Rosehip Arowana" },
  { id: "bloom-bass", name: "Bloom Bass" },
  { id: "cherry-blossom-fantail", name: "Cherry Blossom Fantail" },
  { id: "wisteria-guppy", name: "Wisteria Guppy" },
  { id: "rainbow-needlefish", name: "Rainbow Needlefish" },
  { id: "sunburn-trout", name: "Sunburn Trout" },
  { id: "mango-tang", name: "Mango Tang" },
  { id: "tiki-triggerfish", name: "Tiki Triggerfish" },
  { id: "lagoon-parrotfish", name: "Lagoon Parrotfish" },
  { id: "pumpkin-perch", name: "Pumpkin Perch" },
  { id: "turkeytail-gurnard", name: "Turkeytail Gurnard" },
  { id: "raven-gar", name: "Raven Gar" },
  { id: "amber-arapaima", name: "Amber Arapaima" },
  { id: "frostbite-flounder", name: "Frostbite Flounder" },
  { id: "silver-bell-angelfish", name: "Silver Bell Angelfish" },
  { id: "nutcracker-triggerfish", name: "Nutcracker Triggerfish" },
  { id: "hollyberry-fantail", name: "Hollyberry Fantail" },
  { id: "thunder-pike", name: "Thunder Pike" },
  { id: "lanternfin", name: "Lanternfin" },
  { id: "stained-glass-angelfish", name: "Stained Glass Angelfish" },
  { id: "peacock-killifish", name: "Peacock Killifish" },
  { id: "maypole-oarfish", name: "Maypole Oarfish" },
  { id: "hummingbird-swordfish", name: "Hummingbird Swordfish" },
  { id: "tidal-marlin", name: "Tidal Marlin" },
  { id: "solar-flare-lionfish", name: "Solar Flare Lionfish" },
  { id: "volcano-grouper", name: "Volcano Grouper" },
  { id: "bonfire-salmon", name: "Bonfire Salmon" },
  { id: "haunted-anglerfish", name: "Haunted Anglerfish" },
  { id: "harvest-moonfish", name: "Harvest Moonfish" },
  { id: "glacier-narwhalfish", name: "Glacier Narwhalfish" },
  { id: "chandelier-seadragon", name: "Chandelier Seadragon" },
  { id: "blizzard-barracuda", name: "Blizzard Barracuda" },
  { id: "golden-peach-koi", name: "Golden Peach Koi" },
  { id: "moonlit-sturgeon", name: "Moonlit Sturgeon" },
  { id: "rosewing-swallowtail", name: "Rosewing Swallowtail" },
  { id: "verdant-paddlefish", name: "Verdant Paddlefish" },
  { id: "treasure-chest-boxfish", name: "Treasure Chest Boxfish" },
  { id: "summer-storm-sailfish", name: "Summer Storm Sailfish" },
  { id: "cornucopia-koi", name: "Cornucopia Koi" },
  { id: "phantom-coelacanth", name: "Phantom Coelacanth" },
  { id: "north-star-swordfish", name: "North Star Swordfish" },
  { id: "snow-queen-arowana", name: "Snow Queen Arowana" },
  { id: "starfall-dragonfish", name: "Starfall Dragonfish" },
  { id: "blossomtide-leviathan", name: "Blossomtide Leviathan" },
  { id: "sunfire-phoenixfish", name: "Sunfire Phoenixfish" },
  { id: "everember-wyrmfish", name: "Everember Wyrmfish" },
  { id: "aurora-ray", name: "Aurora Ray" },
  // Mining, docs/design/gathering.md: the tool, what the mine gives (raw, GATHER-11), and the cut jewels.
  { id: "pickaxe", name: "Trusty Pickaxe" },
  { id: "stone-pickaxe", name: "Stone Pickaxe" },
  { id: "copper-pickaxe", name: "Copper Pickaxe" },
  { id: "iron-pickaxe", name: "Iron Pickaxe" },
  { id: "gold-pickaxe", name: "Gold Pickaxe" },
  { id: "diamond-pickaxe", name: "Diamond Pickaxe" },
  { id: "darksteel-pickaxe", name: "Darksteel Pickaxe" },
  { id: "mythreal-pickaxe", name: "Mythreal Pickaxe" },
  { id: "adamantine-pickaxe", name: "Adamantine Pickaxe" },
  { id: "necronium-pickaxe", name: "Necronium Pickaxe" },
  { id: "stone", name: "Stone" },
  { id: "coal", name: "Coal" },
  { id: "copper-ore", name: "Copper Ore" },
  { id: "sand", name: "Sand" }, // smelts into Glass (SMELT-3)
  { id: "iron-ore", name: "Iron Ore" },
  { id: "gold-ore", name: "Gold Ore" },
  { id: "darksteel-ore", name: "Darksteel Ore" },
  { id: "mythreal-ore", name: "Mythreal Ore" },
  { id: "adamantine-ore", name: "Adamantine Ore" },
  { id: "necronium-ore", name: "Necronium Ore" },
  // Smelted, docs/design/smelters.md.
  { id: "copper-ingot", name: "Copper Ingot" },
  { id: "iron-ingot", name: "Iron Ingot" },
  { id: "gold-ingot", name: "Gold Ingot" },
  { id: "darksteel-ingot", name: "Darksteel Ingot" },
  { id: "mythreal-ingot", name: "Mythreal Ingot" },
  { id: "adamantine-ingot", name: "Adamantine Ingot" },
  { id: "necronium-ingot", name: "Necronium Ingot" },
  { id: "glass", name: "Glass" },
  // For alchemy and magic, docs/design/crafting.md (CRAFT-8).
  { id: "glass-bottle", name: "Glass Bottle" },
  { id: "paper", name: "Paper" },
  { id: "uncut-diamond", name: "Uncut Diamond" },
  { id: "diamond", name: "Diamond" }, // cut at the workbench (CRAFT-7)
  { id: "uncut-bloomstone", name: "Uncut Bloomstone" },
  { id: "uncut-sunburst-ruby", name: "Uncut Sunburst Ruby" },
  { id: "uncut-amberleaf", name: "Uncut Amberleaf" },
  { id: "uncut-frost-sapphire", name: "Uncut Frost Sapphire" },
  { id: "bloomstone", name: "Bloomstone" },
  { id: "sunburst-ruby", name: "Sunburst Ruby" },
  { id: "amberleaf", name: "Amberleaf" },
  { id: "frost-sapphire", name: "Frost Sapphire" },
  // Farming, docs/design/farming.md: the can, the seeds, the crops.
  { id: "watering-can", name: "Trusty Watering can" },
  { id: "stone-watering-can", name: "Stone Watering can" },
  { id: "copper-watering-can", name: "Copper Watering can" },
  { id: "iron-watering-can", name: "Iron Watering can" },
  { id: "gold-watering-can", name: "Gold Watering can" },
  { id: "diamond-watering-can", name: "Diamond Watering can" },
  { id: "darksteel-watering-can", name: "Darksteel Watering can" },
  { id: "mythreal-watering-can", name: "Mythreal Watering can" },
  { id: "adamantine-watering-can", name: "Adamantine Watering can" },
  { id: "necronium-watering-can", name: "Necronium Watering can" },
  { id: "strawberry-seeds", name: "Strawberry seeds" },
  { id: "peach-seeds", name: "Peach seeds" },
  { id: "pumpkin-seeds", name: "Pumpkin seeds" },
  { id: "coffee-seeds", name: "Coffee seeds" },
  { id: "thistle-seeds", name: "Thistle seeds" },
  { id: "strawberry", name: "Strawberry" },
  { id: "peach", name: "Peach" },
  { id: "pumpkin", name: "Pumpkin" },
  { id: "coffee-beans", name: "Coffee Beans" },
  { id: "thistle", name: "Thistle" },
  // Foraging, docs/design/gathering.md: the tool, the wood and each woodland's discovery.
  { id: "axe", name: "Trusty Axe" },
  { id: "stone-axe", name: "Stone Axe" },
  { id: "copper-axe", name: "Copper Axe" },
  { id: "iron-axe", name: "Iron Axe" },
  { id: "gold-axe", name: "Gold Axe" },
  { id: "diamond-axe", name: "Diamond Axe" },
  { id: "darksteel-axe", name: "Darksteel Axe" },
  { id: "mythreal-axe", name: "Mythreal Axe" },
  { id: "adamantine-axe", name: "Adamantine Axe" },
  { id: "necronium-axe", name: "Necronium Axe" },
  { id: "oak-wood", name: "Oak Wood" },
  { id: "maple-wood", name: "Maple Wood" },
  { id: "willow-wood", name: "Willow Wood" },
  { id: "cherry-wood", name: "Cherry Wood" },
  { id: "wood-planks", name: "Wood Planks" },
  { id: "four-leaf-clover", name: "Four-Leaf Clover" },
  { id: "walnut", name: "Walnut" },
  { id: "owl-feather", name: "Owl Feather" },
  { id: "fairy-truffle", name: "Fairy Truffle" },
  { id: "golden-honeycomb", name: "Golden Honeycomb" },
  { id: "royal-acorn", name: "Royal Acorn" },
  { id: "frostcap-mushroom", name: "Frostcap Mushroom" },
  // docs/design/town.md: needed to Attack in a battle; a free starter from Marnie.
  { id: "sword", name: "Trusty Sword" },
  { id: "stone-sword", name: "Stone Sword" },
  { id: "copper-sword", name: "Copper Sword" },
  { id: "iron-sword", name: "Iron Sword" },
  { id: "gold-sword", name: "Gold Sword" },
  { id: "diamond-sword", name: "Diamond Sword" },
  { id: "darksteel-sword", name: "Darksteel Sword" },
  { id: "mythreal-sword", name: "Mythreal Sword" },
  { id: "adamantine-sword", name: "Adamantine Sword" },
  { id: "necronium-sword", name: "Necronium Sword" },
  // Armor, docs/design/combat.md (COMBAT-16): only made at the workbench.
  { id: "stone-armor", name: "Stone Armor" },
  { id: "copper-armor", name: "Copper Armor" },
  { id: "iron-armor", name: "Iron Armor" },
  { id: "gold-armor", name: "Gold Armor" },
  { id: "diamond-armor", name: "Diamond Armor" },
  { id: "darksteel-armor", name: "Darksteel Armor" },
  { id: "mythreal-armor", name: "Mythreal Armor" },
  { id: "adamantine-armor", name: "Adamantine Armor" },
  { id: "necronium-armor", name: "Necronium Armor" },
  // Battle keepsakes, docs/design/combat.md and 040-marnie-mckeepsake.md.
  { id: "bone", name: "Bone" },
  { id: "serpent-scale", name: "Serpent Scale" },
  { id: "tuft-of-fur", name: "Tuft of Fur" },
  // The mine bosses', docs/design/mine-bosses.md.
  { id: "shed-snakeskin", name: "Shed Snakeskin" },
  { id: "iron-heart", name: "Iron Heart" },
  { id: "ember-scale", name: "Ember Scale" },
  { id: "diamond-monocle", name: "Diamond Monocle" },
  { id: "cracked-helm", name: "Cracked Helm" },
  { id: "velvet-cape", name: "Velvet Cape" },
  { id: "spiked-shell", name: "Spiked Shell" },
  { id: "cursed-crown", name: "Cursed Crown" },
  // Livestock, docs/design/animals.md: Daisy Grazer's free pail, the feed she sells, the milk she buys.
  { id: "milk-pail", name: "Trusty Milk pail" },
  { id: "stone-milk-pail", name: "Stone Milk pail" },
  { id: "copper-milk-pail", name: "Copper Milk pail" },
  { id: "iron-milk-pail", name: "Iron Milk pail" },
  { id: "gold-milk-pail", name: "Gold Milk pail" },
  { id: "diamond-milk-pail", name: "Diamond Milk pail" },
  { id: "darksteel-milk-pail", name: "Darksteel Milk pail" },
  { id: "mythreal-milk-pail", name: "Mythreal Milk pail" },
  { id: "adamantine-milk-pail", name: "Adamantine Milk pail" },
  { id: "necronium-milk-pail", name: "Necronium Milk pail" },
  { id: "feed", name: "Feed" },
  { id: "milk", name: "Milk" },
  // Chicken coops, docs/design/animals.md: eggs Daisy buys.
  { id: "egg", name: "Egg" },
  // Cooked, docs/design/kitchen.md.
  { id: "scrambled-eggs", name: "Scrambled Eggs" },
  { id: "cooked-fish", name: "Cooked Fish" },
  { id: "coffee", name: "Coffee" },
  // The creamery, docs/design/creameries.md: Honey (no source yet, CREAM-7) and what it makes.
  { id: "honey", name: "Honey" },
  { id: "mayonnaise", name: "Mayonnaise" },
  { id: "cheese", name: "Cheese" },
  { id: "yogurt", name: "Yogurt" },
  // Alchemy and magic, docs/design/alchemy.md and magic.md.
  { id: "health-potion", name: "Health Potion" },
  { id: "firebolt-scroll", name: "Firebolt Scroll" },
  { id: "efficiency-1", name: "Efficiency 1 Rune" },
  { id: "efficiency-2", name: "Efficiency 2 Rune" },
  { id: "efficiency-3", name: "Efficiency 3 Rune" },
  { id: "luck-1", name: "Luck 1 Rune" },
  { id: "luck-2", name: "Luck 2 Rune" },
  { id: "luck-3", name: "Luck 3 Rune" },
  { id: "unbreaking-1", name: "Unbreaking 1 Rune" },
  { id: "unbreaking-2", name: "Unbreaking 2 Rune" },
  { id: "unbreaking-3", name: "Unbreaking 3 Rune" },
  { id: "wisdom-1", name: "Wisdom 1 Rune" },
  { id: "wisdom-2", name: "Wisdom 2 Rune" },
  { id: "wisdom-3", name: "Wisdom 3 Rune" },
  { id: "earth-1", name: "Earth 1 Rune" },
  { id: "earth-2", name: "Earth 2 Rune" },
  { id: "earth-3", name: "Earth 3 Rune" },
  { id: "fire-1", name: "Fire 1 Rune" },
  { id: "fire-2", name: "Fire 2 Rune" },
  { id: "fire-3", name: "Fire 3 Rune" },
  { id: "wind-1", name: "Wind 1 Rune" },
  { id: "wind-2", name: "Wind 2 Rune" },
  { id: "wind-3", name: "Wind 3 Rune" },
  { id: "water-1", name: "Water 1 Rune" },
  { id: "water-2", name: "Water 2 Rune" },
  { id: "water-3", name: "Water 3 Rune" },
  // Clothes, docs/ux/avatar.md (AVATAR-26).
  ...CLOTHES.map(({ id, name }) => ({ id, name })),
] as const;

export type ItemId = (typeof ITEMS)[number]["id"];

// Community medals, docs/design/community.md: a colour and a tier, which has no top
// ("gold-medal-2"), so they are a pattern rather than entries in ITEMS. They come after ITEMS in
// the Bag: gold, silver, bronze, each by tier.
export const MEDAL_COLORS = ["gold", "silver", "bronze"] as const;
export type MedalColor = (typeof MEDAL_COLORS)[number];
export type MedalId = `${MedalColor}-medal-${number}`;
/** Anything that can be in the Bag. */
export type BagItemId = ItemId | MedalId;

const MEDAL = /^(gold|silver|bronze)-medal-([1-9][0-9]{0,5})$/;

export const medalId = (color: MedalColor, tier: number): MedalId => `${color}-medal-${tier}`;

/** A medal's colour and tier, or null for anything else. */
export function medalOf(id: unknown): { color: MedalColor; tier: number } | null {
  const match = typeof id === "string" ? MEDAL.exec(id) : null;
  return match ? { color: match[1] as MedalColor, tier: Number(match[2]) } : null;
}

const COLOR_NAME: Record<MedalColor, string> = { gold: "Gold", silver: "Silver", bronze: "Bronze" };

/** An item's name; a medal's is "Gold Community Medal · Tier 2". */
export function itemName(id: BagItemId): string {
  const medal = medalOf(id);
  if (medal) return `${COLOR_NAME[medal.color]} Community Medal · Tier ${medal.tier}`;
  return ITEMS.find((i) => i.id === id)?.name ?? id;
}

/** ITEM-6: an item's name after a number: only money has another word for one ("1 Peachy"). */
export const nameFor = (id: BagItemId, quantity: number): string => (id === "gold" ? peachyWord(quantity) : itemName(id));

/** The picture an item uses: a medal's colour picture ("gold-medal"), else its own id. */
export function itemPicture(id: BagItemId): string {
  const medal = medalOf(id);
  return medal ? `${medal.color}-medal` : id;
}

export interface InventoryItem {
  itemId: BagItemId;
  quantity: number;
}
