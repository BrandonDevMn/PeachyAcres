// Items, docs/specs/008-inventory.md. Shared with the frontend, which shows /items/<id>.png and the
// name. List order is the order the inventory shows them in.

export const ITEMS = [
  { id: "gold", name: "Gold" },
  { id: "fishing-pole", name: "Fishing pole" },
  // Caught at the Trout pond, docs/specs/020-fishing.md.
  { id: "trout", name: "Trout" },
  // The seasonal ponds' own fish, docs/specs/021-seasonal-ponds.md.
  { id: "bloom-bass", name: "Bloom Bass" },
  { id: "sunburn-trout", name: "Sunburn Trout" },
  { id: "pumpkin-perch", name: "Pumpkin Perch" },
  { id: "frostbite-flounder", name: "Frostbite Flounder" },
  // Mining, docs/specs/025-mining.md: the tool, Stone, and each tunnel's jewel.
  { id: "pickaxe", name: "Pickaxe" },
  { id: "stone", name: "Stone" },
  { id: "bloomstone", name: "Bloomstone" },
  { id: "sunburst-ruby", name: "Sunburst Ruby" },
  { id: "amberleaf", name: "Amberleaf" },
  { id: "frost-sapphire", name: "Frost Sapphire" },
  // Farming, docs/specs/029-farming.md: the can, the seeds, the crops.
  { id: "watering-can", name: "Watering can" },
  { id: "strawberry-seeds", name: "Strawberry seeds" },
  { id: "peach-seeds", name: "Peach seeds" },
  { id: "pumpkin-seeds", name: "Pumpkin seeds" },
  { id: "strawberry", name: "Strawberry" },
  { id: "peach", name: "Peach" },
  { id: "pumpkin", name: "Pumpkin" },
  // Foraging, docs/specs/037-foraging.md: the tool, the wood and each woodland's discovery.
  { id: "axe", name: "Axe" },
  { id: "oak-wood", name: "Oak Wood" },
  { id: "fairy-truffle", name: "Fairy Truffle" },
  { id: "golden-honeycomb", name: "Golden Honeycomb" },
  { id: "royal-acorn", name: "Royal Acorn" },
  { id: "frostcap-mushroom", name: "Frostcap Mushroom" },
  // Spec 041: needed to Attack in a battle; a free starter from Marnie.
  { id: "sword", name: "Sword" },
  // Battle keepsakes, docs/specs/039-battles.md and 040-marnie-mckeepsake.md.
  { id: "bone", name: "Bone" },
  { id: "serpent-scale", name: "Serpent Scale" },
  { id: "tuft-of-fur", name: "Tuft of Fur" },
  // Livestock, docs/specs/048-livestock.md: Daisy McMoo's free pail, the feed she sells, the milk she buys.
  { id: "milk-pail", name: "Milk pail" },
  { id: "feed", name: "Feed" },
  { id: "milk", name: "Milk" },
  // Chicken coops, docs/specs/050-chicken-coops.md: eggs Daisy buys.
  { id: "egg", name: "Egg" },
] as const;

export type ItemId = (typeof ITEMS)[number]["id"];

// Community medals, docs/specs/043-community-center.md: a colour and a tier, which has no top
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

/** The picture an item uses: a medal's colour picture ("gold-medal"), else its own id. */
export function itemPicture(id: BagItemId): string {
  const medal = medalOf(id);
  return medal ? `${medal.color}-medal` : id;
}

export interface InventoryItem {
  itemId: BagItemId;
  quantity: number;
}
