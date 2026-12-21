import { describe, expect, it } from "vitest";
import {
  DAY_MS,
  FIRST_PLAN,
  GOAL_ITEMS,
  WEEK_MS,
  awards,
  goalAmount,
  goalOf,
  isGiftQuantity,
  nextPlan,
  ranking,
  weekStartOf,
} from "../../src/game/community";
import { inventoryView, isBagItemId } from "../../src/game/inventory";
import { itemName, itemPicture, medalId, medalOf } from "../../src/shared/items";

// Covers docs/design/community.md (pure logic).

describe("COMM-1: weeks run Monday 00:00 UTC to Sunday", () => {
  it("finds the Monday", () => {
    const monday = Date.UTC(2026, 11, 14); // Monday 14 December 2026
    expect(weekStartOf(monday)).toBe(monday);
    expect(weekStartOf(monday - 1)).toBe(monday - WEEK_MS); // Sunday 23:59:59.999
    expect(weekStartOf(Date.UTC(2026, 11, 19, 15))).toBe(monday); // Saturday
    expect(weekStartOf(monday + WEEK_MS - 1)).toBe(monday);
    expect(WEEK_MS).toBe(7 * DAY_MS);
  });
});

describe("COMM-1, COMM-2: the loop: wood, stone, trout; 50% more each loop, rounded up", () => {
  it("amounts", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(goalAmount)).toEqual([20, 30, 45, 68, 102, 153, 230]);
  });

  it("goals and tiers", () => {
    expect(GOAL_ITEMS).toEqual(["oak-wood", "stone", "trout"]);
    expect(goalOf(FIRST_PLAN)).toEqual({ itemId: "oak-wood", goal: 20, tier: 1 });
    expect(goalOf({ loop: 2, step: 2 })).toEqual({ itemId: "trout", goal: 30, tier: 2 });
  });

  it("a met week moves on; Trout starts the next loop", () => {
    expect(nextPlan({ loop: 1, step: 0 }, true, true)).toEqual({ loop: 1, step: 1 });
    expect(nextPlan({ loop: 1, step: 2 }, true, true)).toEqual({ loop: 2, step: 0 });
  });

  it("a missed week, or a gap nobody played, starts over", () => {
    expect(nextPlan({ loop: 3, step: 1 }, false, true)).toEqual(FIRST_PLAN);
    expect(nextPlan({ loop: 3, step: 1 }, true, false)).toEqual(FIRST_PLAN);
  });
});

describe("COMM-4: ranks and medals", () => {
  const a = { farmId: "a", given: 6, reachedAt: 5 };
  const b = { farmId: "b", given: 6, reachedAt: 3 };
  const c = { farmId: "c", given: 9, reachedAt: 9 };
  const d = { farmId: "d", given: 1, reachedAt: 1 };

  it("most first; a tie goes to whoever got there first", () => {
    expect(ranking([a, b, c, d]).map((g) => g.farmId)).toEqual(["c", "b", "a", "d"]);
    expect(ranking([{ ...a, farmId: "z" }, { ...a, farmId: "y" }]).map((g) => g.farmId)).toEqual(["y", "z"]);
  });

  it("top 3 get gold, silver, bronze at the week's tier", () => {
    expect(awards([a, b, c, d], 20, 2)).toEqual([
      { farmId: "c", place: 1, itemId: "gold-medal-2" },
      { farmId: "b", place: 2, itemId: "silver-medal-2" },
      { farmId: "a", place: 3, itemId: "bronze-medal-2" },
    ]);
  });

  it("a missed goal gives none; fewer givers, fewer medals", () => {
    expect(awards([a, b], 20, 1)).toEqual([]);
    expect(awards([{ farmId: "e", given: 25, reachedAt: 1 }], 20, 1)).toEqual([{ farmId: "e", place: 1, itemId: "gold-medal-1" }]);
  });

  it("gift amounts", () => {
    expect([1, 9999, 0, 10000, 1.5, "2", null].map(isGiftQuantity)).toEqual([true, true, false, false, false, false, false]);
  });
});

describe("COMM-7: medals in the Bag", () => {
  it("ids, names and pictures", () => {
    expect(medalId("silver", 3)).toBe("silver-medal-3");
    expect(medalOf("gold-medal-12")).toEqual({ color: "gold", tier: 12 });
    expect([medalOf("gold-medal-0"), medalOf("gold-medal-01"), medalOf("tin-medal-1"), medalOf(7)]).toEqual([null, null, null, null]);
    expect(itemName("bronze-medal-2")).toBe("Bronze Community Medal · Tier 2");
    expect(itemName("trout")).toBe("Trout");
    expect(itemPicture("gold-medal-4")).toBe("gold-medal");
    expect(itemPicture("trout")).toBe("trout");
    expect([isBagItemId("gold-medal-1"), isBagItemId("trout"), isBagItemId("nope")]).toEqual([true, true, false]);
  });

  it("they stack by colour and tier, after every other item: gold, silver, bronze, then tier", () => {
    const view = inventoryView([
      { itemId: "bronze-medal-1", quantity: 1 },
      { itemId: "gold-medal-2", quantity: 1 },
      { itemId: "gold-medal-1", quantity: 2 },
      { itemId: "silver-medal-1", quantity: 1 },
      { itemId: "tuft-of-fur", quantity: 1 },
      { itemId: "trout", quantity: 3 },
    ]);
    expect(view.map((i) => i.itemId)).toEqual(["trout", "tuft-of-fur", "gold-medal-1", "gold-medal-2", "silver-medal-1", "bronze-medal-1"]);
  });
});
