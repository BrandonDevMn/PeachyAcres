import { describe, expect, it } from "vitest";
import { CHICKEN_NAMES, CHICKEN_PRICE, chickenName } from "../../src/game/livestock";
import { MERCHANTS } from "../../src/game/merchants";

// Covers docs/specs/050-chicken-coops.md (pure logic; the rest is the barn pattern).

describe("Chickens", () => {
  it("100 Gold each, eggs sell for 10, 30 names", () => {
    expect(CHICKEN_PRICE).toBe(100);
    expect(MERCHANTS.daisy.egg).toBe(10);
    expect(CHICKEN_NAMES).toHaveLength(30);
    expect([chickenName(() => 0), chickenName(() => 29)]).toEqual(["Nugget", "Hattie"]);
  });
});
