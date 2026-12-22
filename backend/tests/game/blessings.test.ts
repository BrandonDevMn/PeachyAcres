import { describe, expect, it } from "vitest";
import {
  BLESSING_TEXT,
  FIND_FROM,
  MONTH_NAMES,
  blessingName,
  encounterUpTo,
  energyMaxFor,
  findFrom,
  healthMaxFor,
  plantedWateredDays,
  ranchingBonus,
  realMonthOf,
} from "../../src/game/blessings";
import { startsBattle } from "../../src/game/battle";
import { findDice } from "../../src/shared/chance";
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

describe("TIME-8, TIME-9: finds: 31 or more in the gather's own month, else 41", () => {
  it("each gather has one month", () => {
    expect(ALL.filter((m) => findFrom("fishing", m) === 31)).toEqual([3]);
    expect(ALL.filter((m) => findFrom("foraging", m) === 31)).toEqual([4]);
    expect(ALL.filter((m) => findFrom("mining", m) === 31)).toEqual([5]);
    expect(FIND_FROM).toBe(41);
  });
});

describe("TIME-8: seasonal finds", () => {
  it("June fish, July jewels and August discoveries on a 9 or 10; every other month a 10", () => {
    const on = (gather: "fishing" | "mining" | "foraging", m: RealMonth) => findDice(gather, "bloom-bass", { world: 3, stage: 1 }, m).find((d) => d.itemId === "bloom-bass")!;
    expect(ALL.filter((m) => on("fishing", m).hitsFrom === 9)).toEqual([6]);
    expect(ALL.filter((m) => on("mining", m).hitsFrom === 9)).toEqual([7]);
    expect(ALL.filter((m) => on("foraging", m).hitsFrom === 9)).toEqual([8]);
    expect([on("fishing", 6).percent, on("fishing", 7).percent]).toEqual([20, 10]);
    expect([6, 7, 8].map((m) => BLESSING_TEXT[m as RealMonth])).toEqual([6, 7, 8].map(() => expect.stringContaining("From stage 3-1")));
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
  it("a fed animal gives on 31+ with the bonus, 41+ without; an unfed one never", () => {
    expect(milkRoll(picks(30), true, 1, 10)).toEqual({ d100: 31, milk: true });
    expect(milkRoll(picks(29), true, 1, 10)).toEqual({ d100: 30, milk: false });
    expect(milkRoll(picks(30), true, 1, 0)).toEqual({ d100: 31, milk: false });
    expect(milkRoll(picks(99), false, 1, 10)).toEqual({ d100: 100, milk: false });
  });
  it("a dog finds on 41+ with the bonus", () => {
    expect(adventureRoll(picks(30, 2), 1, 10)).toEqual({ d100: 31, found: "trout" });
    expect(adventureRoll(picks(30), 1, 0)).toEqual({ d100: 31, found: null });
  });
});
