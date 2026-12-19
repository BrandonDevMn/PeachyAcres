import { describe, expect, it } from "vitest";
import { STALLS, barnCost, shortfall } from "../../src/game/barns";

// Covers docs/specs/045-carpenter-and-barns.md (pure logic).

describe("Barn costs", () => {
  it("100 Oak Wood, 100 Stone, 100 Gold, then double, no limit", () => {
    expect(barnCost(1)).toEqual({ "oak-wood": 100, stone: 100, gold: 100 });
    expect([2, 3, 4, 8].map((n) => barnCost(n).gold)).toEqual([200, 400, 800, 12800]);
    expect(barnCost(0)).toEqual(barnCost(1));
    expect(STALLS).toBe(4);
  });

  it("what's missing", () => {
    expect(shortfall({ "oak-wood": 100, stone: 60, gold: 300 }, barnCost(1))).toEqual([{ itemId: "stone", missing: 40 }]);
    expect(shortfall({}, barnCost(1)).map((s) => s.missing)).toEqual([100, 100, 100]);
    expect(shortfall({ "oak-wood": 200, stone: 200, gold: 200 }, barnCost(2))).toEqual([]);
  });
});
