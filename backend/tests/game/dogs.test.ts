import { describe, expect, it } from "vitest";
import { ADVENTURE_ENERGY, COATS, DOG_FINDS, DOG_NAMES, DOG_PRICE, adventureRoll, bedCost, dogName, firstEmptyBed, isCoat } from "../../src/game/dogs";

// Covers docs/specs/056-cavaliers.md, AC-1 to AC-3 (the pure rules).

const dice = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length]!;
};

describe("AC-1: dog beds", () => {
  it("50 Oak Wood and 50 Gold, doubling", () => {
    expect([1, 2, 3].map(bedCost)).toEqual([
      { "oak-wood": 50, gold: 50 },
      { "oak-wood": 100, gold: 100 },
      { "oak-wood": 200, gold: 200 },
    ]);
    expect(bedCost(0)).toEqual({ "oak-wood": 50, gold: 50 });
  });

  it("the first empty bed, or none", () => {
    expect(firstEmptyBed(3, [1, 3])).toBe(2);
    expect(firstEmptyBed(2, [1, 2])).toBeNull();
    expect(firstEmptyBed(0, [])).toBeNull();
  });
});

describe("AC-2: Cavaliers", () => {
  it("200 Gold, two coats, the user's 30 names", () => {
    expect(DOG_PRICE).toBe(200);
    expect(COATS).toEqual(["blenheim", "black-tan"]);
    expect([isCoat("blenheim"), isCoat("merle"), isCoat(undefined)]).toEqual([true, false, false]);
    expect(DOG_NAMES).toHaveLength(30);
    expect(new Set(DOG_NAMES).size).toBe(30);
    expect(dogName(() => 0)).toBe("Biscuit");
    expect(dogName(() => 29)).toBe("Sprout");
  });
});

describe("AC-3: adventures", () => {
  it("5 energy; 51+ finds at Ranching 1, then a d3: wood, stone, trout", () => {
    expect(ADVENTURE_ENERGY).toBe(5);
    expect(DOG_FINDS).toEqual(["oak-wood", "stone", "trout"]);
    expect(adventureRoll(dice(50, 0))).toEqual({ d100: 51, found: "oak-wood" });
    expect(adventureRoll(dice(50, 1)).found).toBe("stone");
    expect(adventureRoll(dice(50, 2)).found).toBe("trout");
    expect(adventureRoll(dice(49))).toEqual({ d100: 50, found: null });
    expect(adventureRoll(dice(49, 2), 2)).toEqual({ d100: 50, found: "trout" }); // Ranching 2
  });
});
