import { describe, expect, it } from "vitest";
import { CAST_ENERGY, CATCH_FROM, FISHING_SPOTS, castOutcome, castRefusal, isSpotId, rollD100 } from "../../src/game/fishing";

// Covers docs/specs/020-fishing.md AC-3 and the order of rule 4's checks (pure logic).

describe("AC-3: the roll and the catch", () => {
  it("rolls a whole number from 1 to 100, each equally likely", () => {
    const asked: number[] = [];
    const roll = (n: number) => rollD100((max) => {
      asked.push(max);
      return n;
    });
    expect(roll(0)).toBe(1);
    expect(roll(99)).toBe(100);
    expect(asked).toEqual([100, 100]);
  });

  it.each([
    [1, null],
    [50, null],
    [51, "trout"],
    [100, "trout"],
  ])("a roll of %s catches %s at the Trout pond", (roll, item) => {
    expect(castOutcome("trout-pond", roll)).toEqual(item ? { itemId: item, quantity: 1 } : null);
  });

  it("costs 10 energy and catches from 51", () => {
    expect(CAST_ENERGY).toBe(10);
    expect(CATCH_FROM).toBe(51);
  });
});

describe("Rule 4.2: what stops a cast, in order", () => {
  it.each([
    [{ hasPole: false, energy: 0 }, "no_fishing_pole"],
    [{ hasPole: false, energy: 100 }, "no_fishing_pole"],
    [{ hasPole: true, energy: 9 }, "too_tired"],
    [{ hasPole: true, energy: 10 }, null],
  ] as const)("%o → %s", (state, refusal) => {
    expect(castRefusal(state)).toBe(refusal);
  });
});

describe("Spots", () => {
  it("the Trout pond is the only one", () => {
    expect(Object.keys(FISHING_SPOTS)).toEqual(["trout-pond"]);
    expect(isSpotId("trout-pond")).toBe(true);
    expect(isSpotId("ocean")).toBe(false);
    expect(isSpotId(7)).toBe(false);
  });
});
