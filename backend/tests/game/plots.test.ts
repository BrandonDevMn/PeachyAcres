import { describe, expect, it } from "vitest";
import { FIELD_SLOTS, SECOND_PLOT_PRICE, fieldView, isPlot, plotCounts, plotPrice, storedSlot } from "../../src/game/farming";

// Covers docs/design/farming.md (pure logic).

describe("FARM-2: prices: Plot 1 free, then double, no limit", () => {
  it("each plot's price", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 10].map(plotPrice)).toEqual([0, 250, 500, 1000, 2000, 4000, 8000, 64000]);
    expect(SECOND_PLOT_PRICE).toBe(250);
  });
});

describe("FARM-3: slots are stored numbered across plots", () => {
  it("plot 2's slot 1 is 11; plot 1 is today's field", () => {
    expect([storedSlot(1, 1), storedSlot(1, 10), storedSlot(2, 1), storedSlot(3, 10)]).toEqual([1, 10, 11, 30]);
    expect(FIELD_SLOTS).toBe(10);
  });

  it("a plot's view shows its own slots as 1 to 10", () => {
    const rows = [
      { slot: 1, crop: "strawberry", plantedDay: 0, wateredDays: 3, lastWateredDay: 2 },
      { slot: 12, crop: "strawberry", plantedDay: 0, wateredDays: 10, lastWateredDay: 4 },
    ];
    const one = fieldView(rows, 5);
    const two = fieldView(rows, 5, 2);
    expect(one[0]).toMatchObject({ slot: 1, crop: "strawberry", wateredDays: 3 });
    expect(one[1]).toMatchObject({ slot: 2, crop: null });
    expect(two[0]).toMatchObject({ slot: 1, crop: null });
    expect(two[1]).toMatchObject({ slot: 2, crop: "strawberry", sprouted: true, mayBear: true });
    expect(two.map((s) => s.slot)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});

describe("FARM-4: owned plots and counts", () => {
  it("a plot number from 1 to the number owned", () => {
    expect([isPlot(1, 1), isPlot(2, 3), isPlot(3, 2), isPlot(0, 2), isPlot(1.5, 2), isPlot("1", 2)]).toEqual([true, true, false, false, false, false]);
  });

  it("thirsty, growing and empty; ripe is always 0, for older pages (BE-7)", () => {
    const rows = [
      { slot: 1, crop: "strawberry", plantedDay: 0, wateredDays: 10, lastWateredDay: 4 }, // sprouted, needs water
      { slot: 2, crop: "strawberry", plantedDay: 0, wateredDays: 3, lastWateredDay: 4 }, // growing, needs water
      { slot: 3, crop: "strawberry", plantedDay: 0, wateredDays: 3, lastWateredDay: 5 }, // growing, watered today
    ];
    expect(plotCounts(fieldView(rows, 5))).toEqual({ ripe: 0, thirsty: 2, growing: 3, empty: 7 });
    expect(plotCounts(fieldView([], 5))).toEqual({ ripe: 0, thirsty: 0, growing: 0, empty: 10 });
  });
});
