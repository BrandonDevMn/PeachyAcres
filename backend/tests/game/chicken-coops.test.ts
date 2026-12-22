import { describe, expect, it } from "vitest";
import { CHICKEN_NAMES, CHICKEN_PRICE, chickenName } from "../../src/game/livestock";
import { MERCHANTS } from "../../src/game/merchants";

// Covers docs/design/animals.md (pure logic; the rest is the barn pattern).

describe("ANIMAL-4, ANIMAL-5: chickens", () => {
  it("100 Peachies each, eggs sell for 10, 30 names", () => {
    expect(CHICKEN_PRICE).toBe(100);
    expect(MERCHANTS.daisy.egg).toBe(10);
    expect(CHICKEN_NAMES).toHaveLength(30);
    expect([chickenName(() => 0), chickenName(() => 29)]).toEqual(["Nugget", "Hattie"]);
  });
});
