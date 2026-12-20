import { describe, expect, it } from "vitest";
import {
  DAYS_TO_RIPEN,
  FIELD_SLOTS,
  WATER_ENERGY,
  daysLeftInMonth,
  fieldView,
  hasWithered,
  isRipe,
  isSlot,
  needsWater,
  plantRefusal,
  waterAllPlan,
} from "../../src/game/farming";
import { CROPS, WINTURR_ABOUT, cropById, cropFor } from "../../src/shared/crops";

// Covers docs/design/farming.md (pure logic).

const row = (over: Partial<{ slot: number; crop: string; wateredDays: number; lastWateredDay: number | null }> = {}) => ({
  slot: 1,
  crop: "strawberry",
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
    expect(WINTURR_ABOUT).toBe("The ground freezes, and farmland becomes dormant.");
    expect(CROPS.map((c) => c.seed)).toEqual(["strawberry-seeds", "peach-seeds", "pumpkin-seeds"]);
    expect(cropById("peach")!.name).toBe("Peaches");
    expect(cropById("turnip")).toBeNull();
  });

  it("one plot of 10 slots; 10 days; 1 energy", () => {
    expect([FIELD_SLOTS, DAYS_TO_RIPEN, WATER_ENERGY]).toEqual([10, 10, 1]);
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

describe("FARM-9: withering", () => {
  it("an unripe crop of another season withers; a ripe one stays", () => {
    expect(hasWithered(row(), 31, "soomer")).toBe(true);
    expect(hasWithered(row(), 3, "sprong")).toBe(false);
    expect(hasWithered(row({ wateredDays: 10, lastWateredDay: 29 }), 30, "soomer")).toBe(false);
    expect(hasWithered(row({ crop: "turnip" }), 3, "sprong")).toBe(true);
  });

  it("days left in the month", () => {
    expect([daysLeftInMonth(0), daysLeftInMonth(21), daysLeftInMonth(29), daysLeftInMonth(30)]).toEqual([30, 9, 1, 30]);
  });
});

describe("FARM-4: the field view", () => {
  it("10 slots; empty, growing, watered today, ripe; withered ones empty", () => {
    const view = fieldView(
      [
        row({ slot: 2, wateredDays: 3, lastWateredDay: 5 }),
        row({ slot: 4, wateredDays: 10, lastWateredDay: 4 }),
        row({ slot: 6, crop: "pumpkin" }),
        row({ slot: 7, wateredDays: 12, lastWateredDay: 5 }),
      ],
      5,
      "sprong",
    );
    expect(view).toHaveLength(10);
    expect(view[0]).toEqual({ slot: 1, crop: null, wateredDays: 0, wateredToday: false, ripe: false });
    expect(view[1]).toEqual({ slot: 2, crop: "strawberry", wateredDays: 3, wateredToday: true, ripe: false });
    expect(view[3]).toEqual({ slot: 4, crop: "strawberry", wateredDays: 10, wateredToday: false, ripe: true });
    expect(view[5]!.crop).toBeNull();
    expect(view[6]!.wateredDays).toBe(10);
  });
});

describe("FARM-6: watering", () => {
  const field = fieldView(
    [row({ slot: 1 }), row({ slot: 2, lastWateredDay: 5, wateredDays: 1 }), row({ slot: 3 }), row({ slot: 4, wateredDays: 10, lastWateredDay: 4 }), row({ slot: 5 })],
    5,
    "sprong",
  );

  it("only growing, unwatered, unripe slots need water", () => {
    expect(field.filter(needsWater).map((s) => s.slot)).toEqual([1, 3, 5]);
  });

  it("Water all goes in slot order as far as energy allows", () => {
    expect(waterAllPlan(field, 10)).toEqual([1, 3, 5]);
    expect(waterAllPlan(field, 2)).toEqual([1, 3]);
    expect(waterAllPlan(field, 0)).toEqual([]);
    expect(waterAllPlan(field, -3)).toEqual([]);
  });
});

describe("FARM-5: planting", () => {
  it.each([
    [{ month: "winturr", slotTaken: true, hasSeed: false }, "out_of_season"],
    [{ month: "sprong", slotTaken: true, hasSeed: false }, "slot_taken"],
    [{ month: "sprong", slotTaken: false, hasSeed: false }, "no_seed"],
    [{ month: "fumble", slotTaken: false, hasSeed: true }, null],
  ] as const)("%o → %s", (state, refusal) => {
    expect(plantRefusal(state)).toBe(refusal);
  });
});
