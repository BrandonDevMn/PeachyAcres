import { describe, expect, it } from "vitest";
import { ADVENTURE_ENERGY, COATS, DOG_FINDS, DOG_NAMES, DOG_PRICE, KENNEL_SPOTS, adventureRoll, dogName, firstOpenSpot, isCoat, kennelCost, kennelOf } from "../../src/game/dogs";

// Covers docs/design/dogs.md (the pure rules).

const dice = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length]!;
};

describe("DOG-1: kennels", () => {
  it("50 Oak Wood, 50 Stone and 50 Peachies, doubling", () => {
    expect([1, 2, 3].map(kennelCost)).toEqual([50, 100, 200].map((n) => ({ "oak-wood": n, stone: n, gold: n })));
    expect(kennelCost(0)).toEqual(kennelCost(1));
  });

  it("DOG-2: four dogs to a kennel; the first open spot, or none", () => {
    expect(KENNEL_SPOTS).toBe(4);
    expect([1, 4, 5, 8, 9].map(kennelOf)).toEqual([1, 1, 2, 2, 3]);
    expect(firstOpenSpot(1, [1, 3])).toBe(2);
    expect(firstOpenSpot(2, [1, 2, 3, 4])).toBe(5);
    expect(firstOpenSpot(1, [1, 2, 3, 4])).toBeNull();
    expect(firstOpenSpot(0, [])).toBeNull();
  });
});

describe("DOG-2, DOG-3: Cavaliers", () => {
  it("200 Peachies, two coats, the user's 30 names", () => {
    expect(DOG_PRICE).toBe(200);
    expect(COATS).toEqual(["blenheim", "black-tan"]);
    expect([isCoat("blenheim"), isCoat("merle"), isCoat(undefined)]).toEqual([true, false, false]);
    expect(DOG_NAMES).toHaveLength(30);
    expect(new Set(DOG_NAMES).size).toBe(30);
    expect(dogName(() => 0)).toBe("Biscuit");
    expect(dogName(() => 29)).toBe("Sprout");
  });
});

describe("DOG-4: adventures", () => {
  it("5 energy; 41+ finds at Ranching 1, then a d3: wood, stone, trout", () => {
    expect(ADVENTURE_ENERGY).toBe(5);
    expect(DOG_FINDS).toEqual(["oak-wood", "stone", "trout"]);
    expect(adventureRoll(dice(40, 0))).toEqual({ d100: 41, found: "oak-wood" });
    expect(adventureRoll(dice(40, 1)).found).toBe("stone");
    expect(adventureRoll(dice(40, 2)).found).toBe("trout");
    expect(adventureRoll(dice(39))).toEqual({ d100: 40, found: null });
    expect(adventureRoll(dice(39, 2), 2)).toEqual({ d100: 40, found: "trout" }); // Ranching 2
  });
});
