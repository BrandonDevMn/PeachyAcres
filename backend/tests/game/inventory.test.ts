import { describe, expect, it } from "vitest";
import { STARTING_ITEMS, inventoryView, isItemId } from "../../src/game/inventory";
import { ITEMS } from "../../src/shared/items";

// Covers docs/design/items.md (pure logic), AC-1 and AC-3.

describe("ITEM-1: items", () => {
  it("lists Gold then Fishing pole (then Trout, docs/design/gathering.md, then the seasonal fish, docs/design/gathering.md)", () => {
    expect(ITEMS).toEqual([
      { id: "gold", name: "Gold" },
      { id: "fishing-pole", name: "Fishing pole" },
      { id: "trout", name: "Trout" },
      { id: "bloom-bass", name: "Bloom Bass" },
      { id: "sunburn-trout", name: "Sunburn Trout" },
      { id: "pumpkin-perch", name: "Pumpkin Perch" },
      { id: "frostbite-flounder", name: "Frostbite Flounder" },
      // docs/design/gathering.md.
      { id: "pickaxe", name: "Pickaxe" },
      { id: "stone", name: "Stone" },
      { id: "bloomstone", name: "Bloomstone" },
      { id: "sunburst-ruby", name: "Sunburst Ruby" },
      { id: "amberleaf", name: "Amberleaf" },
      { id: "frost-sapphire", name: "Frost Sapphire" },
      // docs/design/farming.md.
      { id: "watering-can", name: "Watering can" },
      { id: "strawberry-seeds", name: "Strawberry seeds" },
      { id: "peach-seeds", name: "Peach seeds" },
      { id: "pumpkin-seeds", name: "Pumpkin seeds" },
      { id: "strawberry", name: "Strawberry" },
      { id: "peach", name: "Peach" },
      { id: "pumpkin", name: "Pumpkin" },
      // Foraging, docs/design/gathering.md.
      { id: "axe", name: "Axe" },
      { id: "oak-wood", name: "Oak Wood" },
      { id: "fairy-truffle", name: "Fairy Truffle" },
      { id: "golden-honeycomb", name: "Golden Honeycomb" },
      { id: "royal-acorn", name: "Royal Acorn" },
      { id: "frostcap-mushroom", name: "Frostcap Mushroom" },
      // docs/design/town.md.
      { id: "sword", name: "Sword" },
      // Battle keepsakes, docs/design/town.md.
      { id: "bone", name: "Bone" },
      { id: "serpent-scale", name: "Serpent Scale" },
      { id: "tuft-of-fur", name: "Tuft of Fur" },
      // docs/design/animals.md.
      { id: "milk-pail", name: "Milk pail" },
      { id: "feed", name: "Feed" },
      { id: "milk", name: "Milk" },
      // docs/design/animals.md.
      { id: "egg", name: "Egg" },
    ]);
  });

  it("ITEM-3: starts a new character with nothing", () => {
    expect(STARTING_ITEMS).toEqual([]);
  });

  it("knows its item ids", () => {
    expect(isItemId("gold")).toBe(true);
    expect(isItemId("sword")).toBe(true); // docs/design/town.md
    expect(isItemId("shield")).toBe(false);
    expect(isItemId(1)).toBe(false);
  });
});

describe("ITEM-1, ITEM-2: inventoryView", () => {
  it("sorts into list order and keeps only known items with a whole quantity of 1 or more", () => {
    expect(
      inventoryView([
        { itemId: "fishing-pole", quantity: 1 },
        { itemId: "shield", quantity: 3 },
        { itemId: "gold", quantity: 10 },
      ]),
    ).toEqual([
      { itemId: "gold", quantity: 10 },
      { itemId: "fishing-pole", quantity: 1 },
    ]);
    expect(inventoryView([{ itemId: "gold", quantity: 0 }])).toEqual([]);
    expect(inventoryView([{ itemId: "gold", quantity: 1.5 }])).toEqual([]);
    expect(inventoryView([])).toEqual([]);
  });
});
