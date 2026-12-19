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
] as const;

export type ItemId = (typeof ITEMS)[number]["id"];

export interface InventoryItem {
  itemId: ItemId;
  quantity: number;
}
