import { describe, expect, it } from "vitest";
import {
  BLESSING_TEXT,
  FIND_FROM,
  MONTH_NAMES,
  blessingName,
  energyMaxFor,
  findFrom,
  healthMaxFor,
  plantedWateredDays,
  ranchingBonus,
  realMonthOf,
} from "../../src/game/blessings";
import { afterSleep } from "../../src/game/sleep";
import { milkRoll } from "../../src/game/livestock";
import { adventureRoll } from "../../src/game/dogs";
import { picks } from "../helpers/session";
import { toStats } from "../../src/game/stats";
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

  it("names a blessing plainly", () => {
    expect(ALL.map(blessingName)).toEqual(MONTH_NAMES.map((m) => `Blessing of ${m}`));
  });
});

describe("TIME-8, TIME-9: finds: 36 or more in the gather's own month, else 46", () => {
  it("each gather has one month", () => {
    expect(ALL.filter((m) => findFrom("fishing", m) === 36)).toEqual([3]);
    expect(ALL.filter((m) => findFrom("foraging", m) === 36)).toEqual([4]);
    expect(ALL.filter((m) => findFrom("mining", m) === 36)).toEqual([5]);
    expect(FIND_FROM).toBe(46);
  });
});

describe("TIME-8: June to October have no blessing", () => {
  it("nothing to say, and nothing changes", () => {
    expect(ALL.filter((m) => BLESSING_TEXT[m] === undefined)).toEqual([6, 7, 8, 9, 10]);
    for (const m of [6, 7, 8, 9, 10] as const) {
      expect((["fishing", "mining", "foraging"] as const).map((g) => findFrom(g, m))).toEqual([46, 46, 46]);
      expect([energyMaxFor(100, m), healthMaxFor(10, m), plantedWateredDays(m), ranchingBonus(m)]).toEqual([100, 10, 0, 0]);
    }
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
  it("a fed animal gives on 36+ with the bonus, 46+ without; an unfed one never", () => {
    expect(milkRoll(picks(35), true, 1, 10)).toEqual({ d100: 36, milk: true });
    expect(milkRoll(picks(34), true, 1, 10)).toEqual({ d100: 35, milk: false });
    expect(milkRoll(picks(35), true, 1, 0)).toEqual({ d100: 36, milk: false });
    expect(milkRoll(picks(99), false, 1, 10)).toEqual({ d100: 100, milk: false });
  });
  it("a dog finds on 46+ with the bonus", () => {
    expect(adventureRoll(picks(35, 2), 1, 10)).toEqual({ d100: 36, found: "trout" });
    expect(adventureRoll(picks(35), 1, 0)).toEqual({ d100: 36, found: null });
  });
});
