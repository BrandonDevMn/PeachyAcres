import { describe, expect, it } from "vitest";
import { COW_NAMES, COW_PRICE, FILL_ENERGY, FILL_FEED, MILK_ENERGY, MILK_FROM, cowName, firstOpenStall, milkRoll } from "../../src/game/livestock";
import { FEED_PRICE, MERCHANTS, STARTERS, stockFor } from "../../src/game/merchants";
import { type ToolKind, toolsOf } from "../../src/shared/tools";

// Covers docs/design/animals.md (pure logic).

/** TOWN-7: a tool's Stone to Diamond tiers as a shop lists them (tool-bonuses.test.ts pins the prices). */
const better = (kind: ToolKind) => toolsOf(kind).filter((t) => t.price).map(({ itemId, price }) => ({ itemId, price }));

describe("ANIMAL-4, ANIMAL-6, ANIMAL-8: the numbers", () => {
  it("are the user's", () => {
    expect([COW_PRICE, FILL_FEED, FILL_ENERGY, MILK_ENERGY, MILK_FROM, FEED_PRICE]).toEqual([250, 1, 1, 1, 41, 1]);
    expect(MERCHANTS.daisy).toEqual({ milk: 20, egg: 10, mayonnaise: 45, cheese: 75 }); // egg: docs/design/animals.md
    expect(STARTERS.daisy).toBe("milk-pail");
    expect(stockFor("daisy", "winturr")).toEqual([
      { itemId: "milk-pail", price: 0 },
      ...better("milk-pail"),
      { itemId: "feed", price: 1 },
    ]);
  });

  it("30 cow names, one at random", () => {
    expect(COW_NAMES).toHaveLength(30);
    expect(cowName(() => 0)).toBe("Buttercup");
    expect(cowName(() => 29)).toBe("Moolinda");
  });
});

describe("ANIMAL-3, ANIMAL-4: stalls", () => {
  it("the first open stall: lowest barn, then lowest stall", () => {
    expect(firstOpenStall(0, [])).toBeNull();
    expect(firstOpenStall(2, [])).toEqual({ barn: 1, stall: 1 });
    const full1 = [1, 2, 3, 4].map((stall) => ({ barn: 1, stall }));
    expect(firstOpenStall(2, full1)).toEqual({ barn: 2, stall: 1 });
    expect(firstOpenStall(1, full1)).toBeNull();
    expect(firstOpenStall(2, [{ barn: 1, stall: 1 }, { barn: 1, stall: 3 }])).toEqual({ barn: 1, stall: 2 });
  });

  it("only in one barn, for moving", () => {
    expect(firstOpenStall(3, [{ barn: 2, stall: 1 }], 2)).toEqual({ barn: 2, stall: 2 });
    expect(firstOpenStall(3, [1, 2, 3, 4].map((stall) => ({ barn: 2, stall })), 2)).toBeNull();
  });
});

describe("ANIMAL-8: milk", () => {
  it("a fed cow on 41 or more; an unfed cow never", () => {
    expect(milkRoll(() => 40, true)).toEqual({ d100: 41, milk: true });
    expect(milkRoll(() => 39, true)).toEqual({ d100: 40, milk: false });
    expect(milkRoll(() => 99, false)).toEqual({ d100: 100, milk: false });
  });
});
