import { describe, expect, it } from "vitest";
import {
  BLESSING_TEXT,
  FIND_FROM,
  MONTH_NAMES,
  SEASONAL_FISH_FROM,
  blessingName,
  encounterUpTo,
  energyMaxFor,
  findFrom,
  healthMaxFor,
  plantedWateredDays,
  ranchingBonus,
  rareFrom,
  realMonthOf,
} from "../../src/game/blessings";
import { startsBattle } from "../../src/game/battle";
import { castOutcome, rollCast } from "../../src/game/fishing";
import { forageOutcome, rollForage, woodlandOf } from "../../src/game/foraging";
import { findOutcome, rollSwing, tunnelOf } from "../../src/game/mining";
import { afterSleep } from "../../src/game/sleep";
import { milkRoll } from "../../src/game/livestock";
import { adventureRoll } from "../../src/game/dogs";
import { picks } from "../helpers/session";
import { toStats } from "../../src/game/stats";
import { pondFor } from "../../src/shared/ponds";
import type { RealMonth } from "../../src/shared/types";

// Covers docs/design/time.md (pure logic). "10%" is +10 points.

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const satisfies readonly RealMonth[];
/** Dice that answer these raw values in turn. */
const draws = (...values: number[]) => {
  let i = 0;
  return () => values[i++]!;
};

describe("TIME-7: the month and its name", () => {
  it("is the server's month in UTC", () => {
    expect(realMonthOf(Date.UTC(2027, 0, 1))).toBe(1);
    expect(realMonthOf(Date.UTC(2027, 11, 31, 23, 59, 59))).toBe(12);
    expect(realMonthOf(Date.UTC(2027, 2, 1) - 1)).toBe(2);
  });

  it("names every month's blessing plainly", () => {
    expect(ALL.map(blessingName)).toEqual(MONTH_NAMES.map((m) => `Blessing of ${m}`));
    expect(ALL.filter((m) => BLESSING_TEXT[m] !== null)).toHaveLength(12);
  });
});

describe("TIME-8, TIME-9: finds: 41 or more in the gather's own month, else 51", () => {
  it("each gather has one month", () => {
    expect(ALL.filter((m) => findFrom("fishing", m) === 41)).toEqual([3]);
    expect(ALL.filter((m) => findFrom("foraging", m) === 41)).toEqual([4]);
    expect(ALL.filter((m) => findFrom("mining", m) === 41)).toEqual([5]);
    expect(FIND_FROM).toBe(51);
  });

  it("the rolls follow it", () => {
    expect(rollCast(draws(40, 0), 3)).toEqual({ d100: 41, d6: 1, pondFish: false });
    expect(rollCast(draws(40), 4).pondFish).toBeNull();
    expect(rollSwing(draws(40, 0), 5)).toEqual({ d100: 41, d10: 1 });
    expect(rollSwing(draws(40), 3).d10).toBeNull();
    expect(rollForage(draws(40, 0), 4)).toEqual({ d100: 41, d10: 1 });
    expect(rollForage(draws(40), 5).d10).toBeNull();
  });
});

describe("TIME-8: seasonal finds", () => {
  it("June: the second roll is a d100, 58 or more is the pond's fish (43%)", () => {
    expect(rollCast(draws(99, 57), 6)).toEqual({ d100: 100, d6: null, pondFish: true });
    expect(rollCast(draws(99, 56), 6)).toEqual({ d100: 100, d6: null, pondFish: false });
    expect(SEASONAL_FISH_FROM).toBe(58);
    expect(castOutcome(pondFor("sprong"), true)).toEqual({ itemId: "bloom-bass", quantity: 1 });
  });

  it("July: the jewel on 9 or 10; August: the discovery on 9 or 10", () => {
    expect(ALL.filter((m) => rareFrom("mining", m) === 9)).toEqual([7]);
    expect(ALL.filter((m) => rareFrom("foraging", m) === 9)).toEqual([8]);
    const tunnel = tunnelOf("sproutstone-tunnel")!;
    const woods = woodlandOf("blossomwood-grove")!;
    expect([findOutcome(tunnel, 9, 7)?.itemId, findOutcome(tunnel, 8, 7)?.itemId, findOutcome(tunnel, 9)?.itemId]).toEqual([tunnel.jewel, "stone", "stone"]);
    expect([forageOutcome(woods, 9, 8)?.itemId, forageOutcome(woods, 8, 8)?.itemId, forageOutcome(woods, 9)?.itemId]).toEqual([
      woods.discovery,
      "oak-wood",
      "oak-wood",
    ]);
  });
});

describe("TIME-8: monsters after a miss: 1-2 usually, 1 in September, 1-4 in October", () => {
  it("the highest roll that starts a battle", () => {
    expect(ALL.map(encounterUpTo)).toEqual([2, 2, 2, 2, 2, 2, 2, 2, 1, 4, 2, 2]);
    expect([startsBattle(1, 9), startsBattle(2, 9), startsBattle(4, 10), startsBattle(5, 10)]).toEqual([true, false, true, false]);
  });
});

describe("TIME-8: January energy and February health: a tenth more", () => {
  it("the maximums", () => {
    expect(ALL.map((m) => energyMaxFor(100, m))).toEqual([110, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100]);
    expect(ALL.map((m) => healthMaxFor(10, m))).toEqual([10, 11, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10]);
    expect(energyMaxFor(10, 1)).toBe(11);
  });

  it("sleep fills to them, and the stats show them; above the month's maximum shows as the maximum", () => {
    const row = { dayCount: 3, energy: 0, energyMax: 100, health: 0, healthMax: 10 };
    expect(afterSleep(row, 1)).toEqual({ dayCount: 4, energy: 110, energyMax: 100, health: 10, healthMax: 10 });
    expect(afterSleep(row, 2)).toEqual({ dayCount: 4, energy: 100, energyMax: 100, health: 11, healthMax: 10 });
    expect(afterSleep(row)).toEqual({ dayCount: 4, energy: 100, energyMax: 100, health: 10, healthMax: 10 });
    expect(toStats({ energy: 110, energyMax: 100, health: 11, healthMax: 10 }, 1)).toEqual({
      energy: { current: 110, max: 110 },
      health: { current: 10, max: 10 },
    });
    expect(toStats({ energy: 110, energyMax: 100, health: 11, healthMax: 10 }, 3)).toEqual({
      energy: { current: 100, max: 100 },
      health: { current: 10, max: 10 },
    });
  });
});

describe("TIME-8: November: a seed starts with 1 watered day", () => {
  it("only in November", () => {
    expect(ALL.map(plantedWateredDays)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]);
  });
});

describe("TIME-8: December: milk, eggs and dog finds come 10 points more often", () => {
  it("only December adds to the Ranching chance", () => {
    expect(ALL.filter((m) => ranchingBonus(m) > 0)).toEqual([12]);
    expect(ranchingBonus(12)).toBe(10);
  });
  it("a fed animal gives on 41+ with the bonus, 51+ without; an unfed one never", () => {
    expect(milkRoll(picks(40), true, 1, 10)).toEqual({ d100: 41, milk: true });
    expect(milkRoll(picks(39), true, 1, 10)).toEqual({ d100: 40, milk: false });
    expect(milkRoll(picks(40), true, 1, 0)).toEqual({ d100: 41, milk: false });
    expect(milkRoll(picks(99), false, 1, 10)).toEqual({ d100: 100, milk: false });
  });
  it("a dog finds on 41+ with the bonus", () => {
    expect(adventureRoll(picks(40, 2), 1, 10)).toEqual({ d100: 41, found: "trout" });
    expect(adventureRoll(picks(40), 1, 0)).toEqual({ d100: 41, found: null });
  });
});
