import { describe, expect, it } from "vitest";
import { GILL_PRICES, gillPrice, isSaleQuantity } from "../../src/game/gill";

// Covers docs/specs/023-gill-mcreel.md, the prices and what can be sold (pure logic).

describe("Gill's prices", () => {
  it("Trout 5, the seasonal fish 20", () => {
    expect(GILL_PRICES).toEqual({ trout: 5, "bloom-bass": 20, "sunburn-trout": 20, "pumpkin-perch": 20, "frostbite-flounder": 20 });
    expect(gillPrice("trout")).toBe(5);
    expect(gillPrice("frostbite-flounder")).toBe(20);
  });

  it("he doesn't buy anything else", () => {
    expect(gillPrice("gold")).toBeNull();
    expect(gillPrice("fishing-pole")).toBeNull();
    expect(gillPrice("toString")).toBeNull();
    expect(gillPrice(5)).toBeNull();
  });

  it.each([
    [1, true],
    [40, true],
    [0, false],
    [-1, false],
    [1.5, false],
    ["2", false],
  ])("quantity %s is %s", (q, ok) => {
    expect(isSaleQuantity(q)).toBe(ok);
  });
});
