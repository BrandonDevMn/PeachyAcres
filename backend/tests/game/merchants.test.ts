import { describe, expect, it } from "vitest";
import { MERCHANTS, SEED_PRICE, STARTERS, isPurchaseQuantity, isSaleQuantity, priceAt, stockFor, stockPrice } from "../../src/game/merchants";
import { type ToolKind, toolsOf } from "../../src/shared/tools";

// Covers the prices of docs/design/town.md (AC-3) and 026-rocky-mcpebble.md (AC-3), and
// what can be sold (pure logic).

/** TOWN-7: a tool's Stone to Diamond tiers as a shop lists them (tool-bonuses.test.ts pins the prices). */
const better = (kind: ToolKind) => toolsOf(kind).slice(1).map(({ itemId, price }) => ({ itemId, price }));

describe("TOWN-2: Gill's prices", () => {
  it("Trout 5, the seasonal fish 20", () => {
    expect(MERCHANTS.gill).toEqual({ trout: 5, "bloom-bass": 20, "sunburn-trout": 20, "pumpkin-perch": 20, "frostbite-flounder": 20 });
    expect(priceAt("gill", "trout")).toBe(5);
  });

  it("he buys nothing else", () => {
    for (const id of ["gold", "fishing-pole", "stone", "bloomstone", "toString", 5]) expect(priceAt("gill", id)).toBeNull();
  });
});

describe("TOWN-2: Rocky's prices", () => {
  it("Stone 2, the four jewels 50", () => {
    expect(MERCHANTS.rocky).toEqual({ stone: 2, bloomstone: 50, "sunburst-ruby": 50, amberleaf: 50, "frost-sapphire": 50 });
    expect(priceAt("rocky", "frost-sapphire")).toBe(50);
  });

  it("he buys no fish or tools", () => {
    for (const id of ["trout", "bloom-bass", "pickaxe", "gold", "hasOwnProperty"]) expect(priceAt("rocky", id)).toBeNull();
  });
});

describe("TOWN-2, TOWN-5: what they sell", () => {
  it("TOWN-7: free starters, and every tier of the tool at its price", () => {
    expect(STARTERS).toEqual({ gill: "fishing-pole", rocky: "pickaxe", petunia: "watering-can", walter: "axe", marnie: "sword", daisy: "milk-pail" }); // timber: docs/design/town.md; marnie: docs/design/town.md; daisy: docs/design/animals.md
    expect(stockFor("walter", "winturr")).toEqual([
      { itemId: "axe", price: 0 },
      { itemId: "stone-axe", price: 100 },
      { itemId: "iron-axe", price: 250 },
      { itemId: "gold-axe", price: 500 },
      { itemId: "diamond-axe", price: 1000 },
    ]);
    expect(MERCHANTS.marnie).toEqual({ bone: 15, "serpent-scale": 15, "tuft-of-fur": 15 }); // docs/design/town.md
    expect(stockFor("marnie", "sprong")).toEqual([{ itemId: "sword", price: 0 }, ...better("sword")]); // docs/design/town.md
    expect(MERCHANTS.walter).toEqual({ "oak-wood": 2, "fairy-truffle": 50, "golden-honeycomb": 50, "royal-acorn": 50, "frostcap-mushroom": 50 });
    expect(stockFor("gill", "sprong")).toEqual([
      { itemId: "fishing-pole", price: 0 },
      { itemId: "stone-fishing-pole", price: 100 },
      { itemId: "iron-fishing-pole", price: 250 },
      { itemId: "gold-fishing-pole", price: 500 },
      { itemId: "diamond-fishing-pole", price: 1000 },
    ]);
    expect(stockFor("rocky", "winturr")).toEqual([
      { itemId: "pickaxe", price: 0 },
      { itemId: "stone-pickaxe", price: 100 },
      { itemId: "iron-pickaxe", price: 250 },
      { itemId: "gold-pickaxe", price: 500 },
      { itemId: "diamond-pickaxe", price: 1000 },
    ]);
    expect(stockPrice("gill", "fishing-pole", "fumble")).toBe(0);
  });

  it("Petunia: this season's seeds at 10 Gold, none in Winter", () => {
    expect(SEED_PRICE).toBe(10);
    expect(stockFor("petunia", "sprong")).toEqual([
      { itemId: "watering-can", price: 0 },
      ...better("watering-can"),
      { itemId: "strawberry-seeds", price: 10 },
    ]);
    expect(stockPrice("petunia", "peach-seeds", "soomer")).toBe(10);
    expect(stockPrice("petunia", "peach-seeds", "sprong")).toBeNull();
    expect(stockFor("petunia", "fumble").map((s) => s.itemId)).toEqual(["watering-can", ...better("watering-can").map((s) => s.itemId), "pumpkin-seeds"]);
    expect(stockFor("petunia", "winturr")).toEqual([{ itemId: "watering-can", price: 0 }, ...better("watering-can")]);
  });

  it("nothing else", () => {
    for (const id of ["pickaxe", "trout", "gold", "constructor", 3]) expect(stockPrice("gill", id, "sprong")).toBeNull();
    expect(stockPrice("rocky", "fishing-pole", "sprong")).toBeNull();
  });

  it("purchase quantities: 1 to 99", () => {
    expect([1, 5, 99, 0, 100, 1.5, "5"].map(isPurchaseQuantity)).toEqual([true, true, true, false, false, false, false]);
  });
});

describe("TOWN-2: Petunia's prices", () => {
  it("she buys the three crops for 40 each, nothing else", () => {
    expect(MERCHANTS.petunia).toEqual({ strawberry: 40, peach: 40, pumpkin: 40 });
    expect(priceAt("petunia", "strawberry-seeds")).toBeNull();
    expect(priceAt("petunia", "trout")).toBeNull();
  });
});

describe("TOWN-3, TOWN-5: quantities", () => {
  it.each([
    [1, true],
    [40, true],
    [0, false],
    [-1, false],
    [1.5, false],
    ["2", false],
  ])("%s is %s", (q, ok) => {
    expect(isSaleQuantity(q)).toBe(ok);
  });
});
