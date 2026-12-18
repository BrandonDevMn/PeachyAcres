import { describe, expect, it } from "vitest";
import { MERCHANTS, STOCK, isSaleQuantity, priceAt, stockPrice } from "../../src/game/merchants";

// Covers the prices of docs/specs/023-gill-mcreel.md (AC-3) and 026-rocky-mcpebble.md (AC-3), and
// what can be sold (pure logic).

describe("Gill's prices (spec 023)", () => {
  it("Trout 5, the seasonal fish 20", () => {
    expect(MERCHANTS.gill).toEqual({ trout: 5, "bloom-bass": 20, "sunburn-trout": 20, "pumpkin-perch": 20, "frostbite-flounder": 20 });
    expect(priceAt("gill", "trout")).toBe(5);
  });

  it("he buys nothing else", () => {
    for (const id of ["gold", "fishing-pole", "stone", "bloomstone", "toString", 5]) expect(priceAt("gill", id)).toBeNull();
  });
});

describe("Rocky's prices (spec 026)", () => {
  it("Stone 2, the four jewels 50", () => {
    expect(MERCHANTS.rocky).toEqual({ stone: 2, bloomstone: 50, "sunburst-ruby": 50, amberleaf: 50, "frost-sapphire": 50 });
    expect(priceAt("rocky", "frost-sapphire")).toBe(50);
  });

  it("he buys no fish or tools", () => {
    for (const id of ["trout", "bloom-bass", "pickaxe", "gold", "hasOwnProperty"]) expect(priceAt("rocky", id)).toBeNull();
  });
});

describe("What they sell (spec 027)", () => {
  it("starter tools, free: Gill a Fishing pole, Rocky a Pickaxe", () => {
    expect(STOCK).toEqual({ gill: { "fishing-pole": 0 }, rocky: { pickaxe: 0 } });
    expect(stockPrice("gill", "fishing-pole")).toBe(0);
    expect(stockPrice("rocky", "pickaxe")).toBe(0);
  });

  it("nothing else", () => {
    for (const id of ["pickaxe", "trout", "gold", "constructor", 3]) expect(stockPrice("gill", id)).toBeNull();
    expect(stockPrice("rocky", "fishing-pole")).toBeNull();
  });
});

describe("quantities", () => {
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
