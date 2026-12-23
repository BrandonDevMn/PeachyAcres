// Items, docs/design/items.md. Shared with the frontend, which shows /items/<id>.png and the
// name. The tools come in tiers (shared/tools.ts). List order is the order the inventory shows them in.

import { peachyWord } from "./money";

export const ITEMS = [
  { id: "gold", name: "Peachies" },
  { id: "fishing-pole", name: "Wooden Fishing pole" },
  { id: "stone-fishing-pole", name: "Stone Fishing pole" },
  { id: "iron-fishing-pole", name: "Iron Fishing pole" },
  { id: "gold-fishing-pole", name: "Gold Fishing pole" },
  { id: "diamond-fishing-pole", name: "Diamond Fishing pole" },
  // Caught at the Trout pond, docs/design/gathering.md.
  { id: "trout", name: "Trout" },
  // The seasonal ponds' own fish, docs/design/gathering.md.
  { id: "bloom-bass", name: "Bloom Bass" },
  { id: "sunburn-trout", name: "Sunburn Trout" },
  { id: "pumpkin-perch", name: "Pumpkin Perch" },
  { id: "frostbite-flounder", name: "Frostbite Flounder" },
  // Mining, docs/design/gathering.md: the tool, what the mine gives (raw, GATHER-11), and the cut jewels.
  { id: "pickaxe", name: "Wooden Pickaxe" },
  { id: "stone-pickaxe", name: "Stone Pickaxe" },
  { id: "iron-pickaxe", name: "Iron Pickaxe" },
  { id: "gold-pickaxe", name: "Gold Pickaxe" },
  { id: "diamond-pickaxe", name: "Diamond Pickaxe" },
  { id: "stone", name: "Stone" },
  { id: "coal", name: "Coal" },
  { id: "iron-ore", name: "Iron Ore" },
  { id: "gold-ore", name: "Gold Ore" },
  // Smelted, docs/design/smelters.md.
  { id: "iron-ingot", name: "Iron Ingot" },
  { id: "gold-ingot", name: "Gold Ingot" },
  { id: "uncut-diamond", name: "Uncut Diamond" },
  { id: "uncut-bloomstone", name: "Uncut Bloomstone" },
  { id: "uncut-sunburst-ruby", name: "Uncut Sunburst Ruby" },
  { id: "uncut-amberleaf", name: "Uncut Amberleaf" },
  { id: "uncut-frost-sapphire", name: "Uncut Frost Sapphire" },
  { id: "bloomstone", name: "Bloomstone" },
  { id: "sunburst-ruby", name: "Sunburst Ruby" },
  { id: "amberleaf", name: "Amberleaf" },
  { id: "frost-sapphire", name: "Frost Sapphire" },
  // Farming, docs/design/farming.md: the can, the seeds, the crops.
  { id: "watering-can", name: "Wooden Watering can" },
  { id: "stone-watering-can", name: "Stone Watering can" },
  { id: "iron-watering-can", name: "Iron Watering can" },
  { id: "gold-watering-can", name: "Gold Watering can" },
  { id: "diamond-watering-can", name: "Diamond Watering can" },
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
  { id: "axe", name: "Wooden Axe" },
  { id: "stone-axe", name: "Stone Axe" },
  { id: "iron-axe", name: "Iron Axe" },
  { id: "gold-axe", name: "Gold Axe" },
  { id: "diamond-axe", name: "Diamond Axe" },
  { id: "oak-wood", name: "Oak Wood" },
  { id: "fairy-truffle", name: "Fairy Truffle" },
  { id: "golden-honeycomb", name: "Golden Honeycomb" },
  { id: "royal-acorn", name: "Royal Acorn" },
  { id: "frostcap-mushroom", name: "Frostcap Mushroom" },
  // docs/design/town.md: needed to Attack in a battle; a free starter from Marnie.
  { id: "sword", name: "Wooden Sword" },
  { id: "stone-sword", name: "Stone Sword" },
  { id: "iron-sword", name: "Iron Sword" },
  { id: "gold-sword", name: "Gold Sword" },
  { id: "diamond-sword", name: "Diamond Sword" },
  // Battle keepsakes, docs/design/combat.md and 040-marnie-mckeepsake.md.
  { id: "bone", name: "Bone" },
  { id: "serpent-scale", name: "Serpent Scale" },
  { id: "tuft-of-fur", name: "Tuft of Fur" },
  // Livestock, docs/design/animals.md: Daisy Grazer's free pail, the feed she sells, the milk she buys.
  { id: "milk-pail", name: "Wooden Milk pail" },
  { id: "stone-milk-pail", name: "Stone Milk pail" },
  { id: "iron-milk-pail", name: "Iron Milk pail" },
  { id: "gold-milk-pail", name: "Gold Milk pail" },
  { id: "diamond-milk-pail", name: "Diamond Milk pail" },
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
