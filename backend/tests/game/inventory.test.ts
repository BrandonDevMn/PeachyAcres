import { describe, expect, it } from "vitest";
import { STARTING_ITEMS, inventoryView, isItemId } from "../../src/game/inventory";
import { ITEMS } from "../../src/shared/items";

// Covers docs/design/items.md (pure logic), AC-1 and AC-3.

describe("ITEM-1: items", () => {
  it("lists Peachies then Fishing pole (then Trout, docs/design/gathering.md, then the seasonal fish, docs/design/gathering.md)", () => {
    expect(ITEMS).toEqual([
      { id: "gold", name: "Peachies" },
      { id: "fishing-pole", name: "Wooden Fishing pole" },
      { id: "stone-fishing-pole", name: "Stone Fishing pole" },
      { id: "copper-fishing-pole", name: "Copper Fishing pole" },
      { id: "iron-fishing-pole", name: "Iron Fishing pole" },
      { id: "gold-fishing-pole", name: "Gold Fishing pole" },
      { id: "diamond-fishing-pole", name: "Diamond Fishing pole" },
      { id: "darksteel-fishing-pole", name: "Darksteel Fishing pole" },
      { id: "mythreal-fishing-pole", name: "Mythreal Fishing pole" },
      { id: "adamantine-fishing-pole", name: "Adamantine Fishing pole" },
      { id: "necronium-fishing-pole", name: "Necronium Fishing pole" },
      { id: "trout", name: "Trout" },
      { id: "puddle-perch", name: "Puddle Perch" },
      { id: "clover-carp", name: "Clover Carp" },
      { id: "buttermilk-catfish", name: "Buttermilk Catfish" },
      { id: "honeycomb-bream", name: "Honeycomb Bream" },
      { id: "bluebell-betta", name: "Bluebell Betta" },
      { id: "thunder-pike", name: "Thunder Pike" },
      { id: "lanternfin", name: "Lanternfin" },
      { id: "golden-peach-koi", name: "Golden Peach Koi" },
      { id: "moonlit-sturgeon", name: "Moonlit Sturgeon" },
      { id: "starfall-dragonfish", name: "Starfall Dragonfish" },
      { id: "aurora-ray", name: "Aurora Ray" },
      { id: "bloom-bass", name: "Bloom Bass" },
      { id: "sunburn-trout", name: "Sunburn Trout" },
      { id: "pumpkin-perch", name: "Pumpkin Perch" },
      { id: "frostbite-flounder", name: "Frostbite Flounder" },
      // docs/design/gathering.md.
      { id: "pickaxe", name: "Wooden Pickaxe" },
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
      { id: "sand", name: "Sand" },
      { id: "iron-ore", name: "Iron Ore" },
      { id: "gold-ore", name: "Gold Ore" },
      { id: "darksteel-ore", name: "Darksteel Ore" },
      { id: "mythreal-ore", name: "Mythreal Ore" },
      { id: "adamantine-ore", name: "Adamantine Ore" },
      { id: "necronium-ore", name: "Necronium Ore" },
      { id: "copper-ingot", name: "Copper Ingot" },
      { id: "iron-ingot", name: "Iron Ingot" },
      { id: "gold-ingot", name: "Gold Ingot" },
      { id: "darksteel-ingot", name: "Darksteel Ingot" },
      { id: "mythreal-ingot", name: "Mythreal Ingot" },
      { id: "adamantine-ingot", name: "Adamantine Ingot" },
      { id: "necronium-ingot", name: "Necronium Ingot" },
      { id: "glass", name: "Glass" },
      { id: "uncut-diamond", name: "Uncut Diamond" },
      { id: "diamond", name: "Diamond" },
      { id: "uncut-bloomstone", name: "Uncut Bloomstone" },
      { id: "uncut-sunburst-ruby", name: "Uncut Sunburst Ruby" },
      { id: "uncut-amberleaf", name: "Uncut Amberleaf" },
      { id: "uncut-frost-sapphire", name: "Uncut Frost Sapphire" },
      { id: "bloomstone", name: "Bloomstone" },
      { id: "sunburst-ruby", name: "Sunburst Ruby" },
      { id: "amberleaf", name: "Amberleaf" },
      { id: "frost-sapphire", name: "Frost Sapphire" },
      // docs/design/farming.md.
      { id: "watering-can", name: "Wooden Watering can" },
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
      // Foraging, docs/design/gathering.md.
      { id: "axe", name: "Wooden Axe" },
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
      { id: "fairy-truffle", name: "Fairy Truffle" },
      { id: "golden-honeycomb", name: "Golden Honeycomb" },
      { id: "royal-acorn", name: "Royal Acorn" },
      { id: "frostcap-mushroom", name: "Frostcap Mushroom" },
      // docs/design/town.md.
      { id: "sword", name: "Wooden Sword" },
      { id: "stone-sword", name: "Stone Sword" },
      { id: "copper-sword", name: "Copper Sword" },
      { id: "iron-sword", name: "Iron Sword" },
      { id: "gold-sword", name: "Gold Sword" },
      { id: "diamond-sword", name: "Diamond Sword" },
      { id: "darksteel-sword", name: "Darksteel Sword" },
      { id: "mythreal-sword", name: "Mythreal Sword" },
      { id: "adamantine-sword", name: "Adamantine Sword" },
      { id: "necronium-sword", name: "Necronium Sword" },
      { id: "armor", name: "Wooden Armor" },
      { id: "stone-armor", name: "Stone Armor" },
      { id: "copper-armor", name: "Copper Armor" },
      { id: "iron-armor", name: "Iron Armor" },
      { id: "gold-armor", name: "Gold Armor" },
      { id: "diamond-armor", name: "Diamond Armor" },
      { id: "darksteel-armor", name: "Darksteel Armor" },
      { id: "mythreal-armor", name: "Mythreal Armor" },
      { id: "adamantine-armor", name: "Adamantine Armor" },
      { id: "necronium-armor", name: "Necronium Armor" },
      // Battle keepsakes, docs/design/town.md.
      { id: "bone", name: "Bone" },
      { id: "serpent-scale", name: "Serpent Scale" },
      { id: "tuft-of-fur", name: "Tuft of Fur" },
      // docs/design/mine-bosses.md.
      { id: "shed-snakeskin", name: "Shed Snakeskin" },
      { id: "iron-heart", name: "Iron Heart" },
      { id: "ember-scale", name: "Ember Scale" },
      { id: "diamond-monocle", name: "Diamond Monocle" },
      { id: "cracked-helm", name: "Cracked Helm" },
      { id: "velvet-cape", name: "Velvet Cape" },
      { id: "spiked-shell", name: "Spiked Shell" },
      { id: "cursed-crown", name: "Cursed Crown" },
      // docs/design/animals.md.
      { id: "milk-pail", name: "Wooden Milk pail" },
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
      // docs/design/animals.md.
      { id: "egg", name: "Egg" },
      { id: "scrambled-eggs", name: "Scrambled Eggs" },
      { id: "cooked-fish", name: "Cooked Fish" },
      { id: "coffee", name: "Coffee" },
      // docs/design/creameries.md.
      { id: "honey", name: "Honey" },
      { id: "mayonnaise", name: "Mayonnaise" },
      { id: "cheese", name: "Cheese" },
      { id: "yogurt", name: "Yogurt" },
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
