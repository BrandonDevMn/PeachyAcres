import { describe, expect, it } from "vitest";
import { STALLS, barnCost, coopCost, shortfall } from "../../src/game/barns";

// Covers docs/design/animals.md (pure logic).

describe("ANIMAL-1: barn costs", () => {
  it("100 Wood Planks, 100 Stone, 100 Peachies, then double, no limit", () => {
    expect(barnCost(1)).toEqual({ "wood-planks": 150, stone: 150, gold: 150 });
    expect([1, 2, 3].map((n) => coopCost(n))).toEqual([100, 200, 400].map((n) => ({ "wood-planks": n, stone: n, gold: n })));
    expect(coopCost(0)).toEqual(coopCost(1));
    expect([2, 3, 4, 8].map((n) => barnCost(n).gold)).toEqual([300, 600, 1200, 19200]);
    expect(barnCost(0)).toEqual(barnCost(1));
    expect(STALLS).toBe(4);
  });

  it("what's missing", () => {
    expect(shortfall({ "wood-planks": 100, stone: 60, gold: 300 }, coopCost(1))).toEqual([{ itemId: "stone", missing: 40 }]);
    expect(shortfall({}, barnCost(1)).map((s) => s.missing)).toEqual([150, 150, 150]);
    expect(shortfall({ "wood-planks": 200, stone: 200, gold: 200 }, coopCost(2))).toEqual([]);
  });
});
