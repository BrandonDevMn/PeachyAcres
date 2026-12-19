import { describe, expect, it } from "vitest";
import { STARTING_ITEMS, inventoryView, isItemId } from "../../src/game/inventory";
import { ITEMS } from "../../src/shared/items";

// Covers docs/specs/008-inventory.md, rules 1, 2 and 5 (pure logic), AC-1 and AC-3.

describe("items (spec 008)", () => {
  it("lists Gold then Fishing pole (then Trout, spec 020, then the seasonal fish, spec 021)", () => {
    expect(ITEMS).toEqual([
      { id: "gold", name: "Gold" },
      { id: "fishing-pole", name: "Fishing pole" },
      { id: "trout", name: "Trout" },
      { id: "bloom-bass", name: "Bloom Bass" },
      { id: "sunburn-trout", name: "Sunburn Trout" },
      { id: "pumpkin-perch", name: "Pumpkin Perch" },
      { id: "frostbite-flounder", name: "Frostbite Flounder" },
      // Spec 025.
      { id: "pickaxe", name: "Pickaxe" },
      { id: "stone", name: "Stone" },
      { id: "bloomstone", name: "Bloomstone" },
      { id: "sunburst-ruby", name: "Sunburst Ruby" },
      { id: "amberleaf", name: "Amberleaf" },
      { id: "frost-sapphire", name: "Frost Sapphire" },
      // Spec 029.
      { id: "watering-can", name: "Watering can" },
      { id: "strawberry-seeds", name: "Strawberry seeds" },
      { id: "peach-seeds", name: "Peach seeds" },
      { id: "pumpkin-seeds", name: "Pumpkin seeds" },
      { id: "strawberry", name: "Strawberry" },
      { id: "peach", name: "Peach" },
      { id: "pumpkin", name: "Pumpkin" },
      // Foraging, spec 037.
      { id: "axe", name: "Axe" },
      { id: "oak-wood", name: "Oak Wood" },
      { id: "fairy-truffle", name: "Fairy Truffle" },
      { id: "golden-honeycomb", name: "Golden Honeycomb" },
      { id: "royal-acorn", name: "Royal Acorn" },
      { id: "frostcap-mushroom", name: "Frostcap Mushroom" },
      // Spec 041.
      { id: "sword", name: "Sword" },
      // Battle keepsakes, spec 040.
      { id: "bone", name: "Bone" },
      { id: "serpent-scale", name: "Serpent Scale" },
      { id: "tuft-of-fur", name: "Tuft of Fur" },
      // Spec 048.
      { id: "milk-pail", name: "Milk pail" },
      { id: "feed", name: "Feed" },
      { id: "milk", name: "Milk" },
      // Spec 050.
      { id: "egg", name: "Egg" },
    ]);
  });

  it("starts a new character with nothing (spec 041; it was 10 Gold, a Fishing pole and a Pickaxe)", () => {
    expect(STARTING_ITEMS).toEqual([]);
  });

  it("knows its item ids", () => {
    expect(isItemId("gold")).toBe(true);
    expect(isItemId("sword")).toBe(true); // spec 041
    expect(isItemId("shield")).toBe(false);
    expect(isItemId(1)).toBe(false);
  });
});

describe("inventoryView", () => {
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
