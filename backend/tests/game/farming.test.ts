import { describe, expect, it } from "vitest";
import {
  DAYS_TO_RIPEN,
  FIELD_SLOTS,
  fieldView,
  isRipe,
  isSlot,
  needsWater,
  plantRefusal,
  waterAllPlan,
} from "../../src/game/farming";
import { CROPS, WINTURR_ABOUT, cropById, cropFor, cropNames, cropsFor } from "../../src/shared/crops";

// Covers docs/design/farming.md (pure logic).

const row = (over: Partial<{ slot: number; crop: string; plantedDay: number; wateredDays: number; lastWateredDay: number | null }> = {}) => ({
  slot: 1,
  crop: "strawberry",
  plantedDay: 0,
  wateredDays: 0,
  lastWateredDay: null,
  ...over,
});

describe("FARM-1: which crop grows when", () => {
  it("Strawberries in Spring, Peaches in Summer, Pumpkins in Fall, nothing in Winter", () => {
    expect(cropFor("sprong")!.id).toBe("strawberry");
    expect(cropFor("soomer")!.id).toBe("peach");
    expect(cropFor("fumble")!.id).toBe("pumpkin");
    expect(cropFor("winturr")).toBeNull();
    expect(WINTURR_ABOUT).toBe("What's already growing keeps growing.");
    expect(CROPS.map((c) => c.seed)).toEqual(["strawberry-seeds", "peach-seeds", "pumpkin-seeds", "coffee-seeds", "thistle-seeds"]);
    expect(cropById("peach")!.name).toBe("Peaches");
    expect(cropById("turnip")).toBeNull();
  });

  it("Coffee Beans and Thistles too in every season but Winter, after the season's own", () => {
    expect((["sprong", "soomer", "fumble", "winturr"] as const).map((m) => cropsFor(m).map((c) => c.id))).toEqual([["strawberry", "coffee-beans", "thistle"], ["peach", "coffee-beans", "thistle"], ["pumpkin", "coffee-beans", "thistle"], []]);
    expect([cropNames("soomer"), cropNames("winturr")]).toEqual(["Peaches, Coffee Beans and Thistles", null]);
  });

  it("one plot of 10 slots; 10 days", () => {
    expect([FIELD_SLOTS, DAYS_TO_RIPEN]).toEqual([10, 10]);
    expect([0, 1, 10, 11, 2.5, "3"].map(isSlot)).toEqual([false, true, true, false, false, false]);
  });
});

describe("FARM-7: ripening", () => {
  it("ripe the morning after the 10th watered day", () => {
    expect(isRipe(row({ wateredDays: 10, lastWateredDay: 12 }), 12)).toBe(false);
    expect(isRipe(row({ wateredDays: 10, lastWateredDay: 12 }), 13)).toBe(true);
    expect(isRipe(row({ wateredDays: 9, lastWateredDay: 12 }), 20)).toBe(false);
    expect(isRipe(row({ wateredDays: 10, lastWateredDay: null }), 20)).toBe(false);
  });
});

describe("FARM-9: the season only decides planting", () => {
  it("a crop from any season stays, growing or ripe, in every season", () => {
    const rows = [row({ slot: 1, wateredDays: 3, lastWateredDay: 20 }), row({ slot: 2, crop: "pumpkin", plantedDay: 89 }), row({ slot: 3, wateredDays: 10, lastWateredDay: 29 })];
    for (const day of [30, 60, 90, 130]) {
      const view = fieldView(rows, day);
      expect(view.slice(0, 3).map((s) => [s.crop, s.ripe])).toEqual([["strawberry", false], ["pumpkin", false], ["strawberry", true]]);
      expect(needsWater(view[0]!)).toBe(true);
    }
  });
});

describe("FARM-4: the field view", () => {
  it("10 slots; empty, growing, watered today, ripe", () => {
    const view = fieldView(
      [
        row({ slot: 2, wateredDays: 3, lastWateredDay: 5 }),
        row({ slot: 4, wateredDays: 10, lastWateredDay: 4 }),
        row({ slot: 6, crop: "pumpkin" }),
        row({ slot: 7, wateredDays: 12, lastWateredDay: 5 }),
      ],
      5,
    );
    expect(view).toHaveLength(10);
    expect(view[0]).toEqual({ slot: 1, crop: null, wateredDays: 0, wateredToday: false, ripe: false });
    expect(view[1]).toEqual({ slot: 2, crop: "strawberry", wateredDays: 3, wateredToday: true, ripe: false });
    expect(view[3]).toEqual({ slot: 4, crop: "strawberry", wateredDays: 10, wateredToday: false, ripe: true });
    expect(view[5]!.crop).toBe("pumpkin");
    expect(view[6]!.wateredDays).toBe(10);
  });
});

describe("FARM-6: watering", () => {
  const field = fieldView(
    [row({ slot: 1 }), row({ slot: 2, lastWateredDay: 5, wateredDays: 1 }), row({ slot: 3 }), row({ slot: 4, wateredDays: 10, lastWateredDay: 4 }), row({ slot: 5 })],
    5,
  );

  it("only growing, unwatered, unripe slots need water", () => {
    expect(field.filter(needsWater).map((s) => s.slot)).toEqual([1, 3, 5]);
  });

  it("Water all goes in slot order as far as energy allows", () => {
    expect(waterAllPlan(field, 10, 3)).toEqual([1, 3, 5]);
    expect(waterAllPlan(field, 14, 5)).toEqual([1, 3]);
    expect(waterAllPlan(field, 4, 5)).toEqual([]);
    expect(waterAllPlan(field, -3, 1)).toEqual([]);
  });
});

describe("FARM-5: planting", () => {
  it.each([
    [null, { month: "winturr", slotTaken: true, hasSeed: false }, "out_of_season"],
    ["coffee-beans", { month: "winturr", slotTaken: false, hasSeed: true }, "out_of_season"],
    ["peach", { month: "sprong", slotTaken: false, hasSeed: true }, "out_of_season"],
    ["strawberry", { month: "sprong", slotTaken: true, hasSeed: false }, "slot_taken"],
    ["strawberry", { month: "sprong", slotTaken: false, hasSeed: false }, "no_seed"],
    ["pumpkin", { month: "fumble", slotTaken: false, hasSeed: true }, null],
    ["coffee-beans", { month: "fumble", slotTaken: false, hasSeed: true }, null],
  ] as const)("%s, %o → %s", (crop, state, refusal) => {
    expect(plantRefusal({ crop: crop && cropById(crop), ...state })).toBe(refusal);
  });
});
