import { describe, expect, it } from "vitest";
import {
  DAYS_TO_SPROUT,
  FIELD_SLOTS,
  bearsFruit,
  fieldView,
  isSlot,
  mayBear,
  needsWater,
  plantRefusal,
  tooLate,
  waterAllPlan,
} from "../../src/game/farming";
import { balance } from "../../src/shared/balance";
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
    expect(WINTURR_ABOUT).toBe("Your plots rest until Spring.");
    expect(CROPS.map((c) => c.seed)).toEqual(["strawberry-seeds", "peach-seeds", "pumpkin-seeds", "coffee-seeds", "thistle-seeds"]);
    expect(cropById("peach")!.name).toBe("Peaches");
    expect(cropById("turnip")).toBeNull();
  });

  it("one season each: Thistles in Spring, Coffee Beans in Fall", () => {
    expect((["sprong", "soomer", "fumble", "winturr"] as const).map((m) => cropsFor(m).map((c) => c.id))).toEqual([["strawberry", "thistle"], ["peach"], ["pumpkin", "coffee-beans"], []]);
    expect([cropNames("sprong"), cropNames("soomer"), cropNames("winturr")]).toEqual(["Strawberries and Thistles", "Peaches", null]);
  });

  it("one plot of 10 slots; 3 days to sprout", () => {
    expect([FIELD_SLOTS, DAYS_TO_SPROUT]).toEqual([10, 3]);
    expect([0, 1, 10, 11, 2.5, "3"].map(isSlot)).toEqual([false, true, true, false, false, false]);
  });
});

describe("FARM-7, FARM-8: sprouting and bearing", () => {
  it("may bear only when it had sprouted yesterday and was watered then", () => {
    expect(mayBear(row({ wateredDays: 3, lastWateredDay: 12 }), 13)).toBe(false); // sprouted this morning: water it once first
    expect(mayBear(row({ wateredDays: 4, lastWateredDay: 12 }), 13)).toBe(true);
    expect(mayBear(row({ wateredDays: 4, lastWateredDay: 12 }), 12)).toBe(false); // watered today
    expect(mayBear(row({ wateredDays: 9, lastWateredDay: 11 }), 13)).toBe(false); // a day was missed
    expect(mayBear(row({ wateredDays: 9 }), 13)).toBe(false);
  });
  it("SKILL-4, SKILL-10: a d100 at the Farming chance, plus the can's bonus: 46 or more at level 1", () => {
    const roll = (d100: number, level = 1, bonus = 0) => bearsFruit(() => d100 - 1, level, bonus);
    expect([roll(45), roll(46), roll(45, 2), roll(31, 1, 15), roll(30, 1, 15), roll(1, 46)]).toEqual([false, true, true, true, false, true]);
  });
  it("FARM-13: what was planted before plants bore: 3 or more waterings have sprouted, and it carries on", () => {
    const view = fieldView([row({ slot: 1, wateredDays: 2, lastWateredDay: 4 }), row({ slot: 2, wateredDays: 10, lastWateredDay: 4 })], 5);
    expect(view.slice(0, 2).map((s) => [s.sprouted, s.mayBear, needsWater(s)])).toEqual([[false, false, true], [true, true, true]]);
  });
});

describe("FARM-12: too late to plant", () => {
  it("day 26 is the last a seed can still bear after: 3 days to sprout, one more, and a roll on day 30", () => {
    expect([tooLate(26), tooLate(27)]).toEqual([false, true]);
    expect(balance.farming.lastPlantingDay).toBe(balance.time.daysPerMonth - DAYS_TO_SPROUT - 1);
  });
});

describe("FARM-4: the field view", () => {
  it("10 slots; empty, a sprout, a plant, one that gave a fruit today; nothing is ever ripe (BE-7)", () => {
    const view = fieldView(
      [
        row({ slot: 2, wateredDays: 2, lastWateredDay: 5 }),
        row({ slot: 4, wateredDays: 10, lastWateredDay: 4 }),
        { ...row({ slot: 7, wateredDays: 12, lastWateredDay: 5 }), fruitDay: 5 },
      ],
      5,
    );
    expect(view).toHaveLength(10);
    expect(view[0]).toEqual({ slot: 1, crop: null, wateredDays: 0, wateredToday: false, ripe: false });
    const crop = "strawberry";
    expect(view[1]).toEqual({ slot: 2, crop, wateredDays: 2, wateredToday: true, ripe: false, sprouted: false, mayBear: false, fruited: false });
    expect(view[3]).toEqual({ slot: 4, crop, wateredDays: 3, wateredToday: false, ripe: false, sprouted: true, mayBear: true, fruited: false });
    expect(view[6]).toMatchObject({ wateredDays: 3, wateredToday: true, fruited: true });
  });
});

describe("FARM-6: watering", () => {
  const field = fieldView(
    [row({ slot: 1 }), row({ slot: 2, lastWateredDay: 5, wateredDays: 1 }), row({ slot: 3 }), row({ slot: 4, wateredDays: 10, lastWateredDay: 4 }), row({ slot: 5 })],
    5,
  );

  it("every plant not watered today needs water, however old", () => {
    expect(field.filter(needsWater).map((s) => s.slot)).toEqual([1, 3, 4, 5]);
  });

  it("Water all goes in slot order as far as energy allows", () => {
    expect(waterAllPlan(field, 10, 3)).toEqual([1, 3, 4]);
    expect(waterAllPlan(field, 14, 5)).toEqual([1, 3]);
    expect(waterAllPlan(field, 4, 5)).toEqual([]);
    expect(waterAllPlan(field, -3, 1)).toEqual([]);
  });
});

describe("FARM-5: planting", () => {
  it.each([
    [null, { month: "winturr", day: 27, slotTaken: true, hasSeed: false }, "out_of_season"],
    ["coffee-beans", { month: "winturr", day: 1, slotTaken: false, hasSeed: true }, "out_of_season"],
    ["peach", { month: "sprong", day: 26, slotTaken: false, hasSeed: true }, "out_of_season"],
    ["strawberry", { month: "sprong", day: 26, slotTaken: true, hasSeed: false }, "slot_taken"],
    ["strawberry", { month: "sprong", day: 26, slotTaken: false, hasSeed: false }, "no_seed"],
    ["strawberry", { month: "sprong", day: 27, slotTaken: true, hasSeed: false }, "too_late"],
    ["pumpkin", { month: "fumble", day: 1, slotTaken: false, hasSeed: true }, null],
    ["coffee-beans", { month: "fumble", day: 1, slotTaken: false, hasSeed: true }, null],
  ] as const)("%s, %o → %s", (crop, state, refusal) => {
    expect(plantRefusal({ crop: crop && cropById(crop), ...state })).toBe(refusal);
  });
});
