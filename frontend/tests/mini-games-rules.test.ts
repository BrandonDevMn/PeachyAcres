import { balance } from "@shared/balance";
import { describe, expect, it } from "vitest";
import { type Side, chop, chopOver, hiveAt, newTree, woodAt } from "../src/miniGames/chop";
import { OPEN, SIDE, beside, digOver, glints, hit, newDig, uncovered } from "../src/miniGames/dig";
import { STEP, newFight, stepFight } from "../src/miniGames/tug";

// Covers docs/design/mini-games.md: the games themselves (the server's side is in backend mini-games.test.ts).

/** The same luck every run. */
function luck(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const RUNS = 400;

/** Plays one fish: `hold` says what the hand does, seeing the fish as it was `late` seconds ago. */
function fight(seed: number, late: number, hold: (pulling: boolean, strain: number) => boolean) {
  const random = luck(seed);
  let f = newFight(random);
  const seen: (typeof f)[] = [];
  while (f.state === "on") {
    seen.push(f);
    const then = seen[Math.max(0, seen.length - 1 - Math.round(late / STEP))]!;
    f = stepFight(f, hold(then.pulling, then.strain), random);
  }
  return f;
}
const share = (won: (seed: number) => number) => Array.from({ length: RUNS }, (_, i) => won(i + 1)).reduce((a, b) => a + b, 0) / RUNS;

describe("MINI-7: Tug of War", () => {
  it("holding all the time snaps the line, and never holding lets it go", () => {
    expect(share((s) => (fight(s, 0, () => true).state === "landed" ? 1 : 0))).toBeLessThan(0.2);
    expect(fight(1, 0, () => false).state).toBe("away");
  });

  it("a fish takes a few seconds, whichever it is", () => {
    const seconds = share((s) => fight(s, 0.3, (pulling) => !pulling).time);
    expect(seconds).toBeGreaterThan(4);
    expect(seconds).toBeLessThan(9);
  });
});

describe("MINI-9: Dig Site", () => {
  it("a tap cracks a tile twice and those beside it once; the third crack opens it", () => {
    let d = newDig([], luck(1));
    d = hit(d, 7);
    expect([d.cracks[7], d.cracks[1], d.cracks[6], d.cracks[8], d.cracks[13], d.cracks[0]]).toEqual([2, 1, 1, 1, 1, 0]);
    d = hit(d, 7);
    expect(d.cracks[7]).toBe(OPEN);
    expect(d.swings).toBe(balance.miniGames.dig.swings - 2);
    expect(hit(d, 7)).toBe(d); // an open tile takes no swing
    expect(beside(0)).toEqual([SIDE, 1]);
  });

  it("each go's finds have a tile; it glints once cracked, and is earned once open", () => {
    let d = newDig([0, 2, 3], luck(3));
    expect(d.under.filter((u) => u !== null).sort()).toEqual([0, 2, 3]);
    const tile = d.under.indexOf(2);
    expect(glints(d, tile)).toBe(false);
    d = hit(d, tile);
    expect([glints(d, tile), uncovered(d)]).toEqual([true, []]);
    d = hit(d, tile);
    expect([glints(d, tile), uncovered(d), digOver(d)]).toEqual([false, [2], false]);
  });

  it("ends with the last swing, or when everything's found", () => {
    let d = newDig([4], luck(5));
    const tile = d.under.indexOf(4);
    expect(digOver(hit(hit(d, tile), tile))).toBe(true);
    for (let i = 0; d.swings > 0; i = (i + 1) % d.cracks.length) if (i !== tile || d.cracks[i]! < 1) d = hit(d, i);
    expect(digOver(d)).toBe(true);
    expect(hit(d, tile)).toBe(d);
  });
});

describe("MINI-10: Chop Chop", () => {
  it("there's always a way past, for every tree", () => {
    for (let seed = 1; seed <= RUNS; seed++) {
      let t = newTree(5, luck(seed));
      while (!chopOver(t)) t = chop(t, t.branches[t.chopped] === "left" || t.branches[t.chopped + 1] === "left" ? "right" : "left");
      expect([t.bumped, t.chopped]).toEqual([false, 5 * balance.miniGames.chop.chopsPerGo]);
    }
  });

  it("a bump ends it: stepping under a branch, or staying where one drops", () => {
    const tree = { ...newTree(1, luck(1)), branches: [null, "left", null, "right", null] as (Side | null)[] };
    expect(chop(tree, "left")).toMatchObject({ bumped: true, chopped: 1 });
    const right = chop(tree, "right");
    expect(right).toMatchObject({ bumped: false, chopped: 1 });
    const under = chop(right, "left");
    expect(under).toMatchObject({ bumped: true, chopped: 1 });
    expect(chop(under, "right")).toBe(under);
  });

  it("each go's wood comes in turn, its beehive a little before", () => {
    expect([woodAt(0), woodAt(4), hiveAt(0)]).toEqual([4, 20, 2]);
  });
});

describe("MINI-11: easygoing", () => {
  const near = (kept: number) => {
    expect(kept).toBeGreaterThan(0.85);
    expect(kept).toBeLessThan(0.99);
  };
  it("Tug of War: someone slow to notice, who forgets one pull in eight, lands about 9 in 10", () => {
    const kept = share((seed) => {
      const mind = luck(seed + 9999);
      let was = false;
      let forgot = false;
      return fight(seed, 0.45, (pulling) => {
        if (pulling && !was) forgot = mind() < 0.125;
        was = pulling;
        return !pulling || forgot;
      }).state === "landed" ? 1 : 0;
    });
    near(kept);
  });

  it("Dig Site: someone who digs where it glints, and otherwise anywhere whole, finds about 9 in 10 of five", () => {
    const kept = share((seed) => {
      const mind = luck(seed + 9999);
      let d = newDig([0, 1, 2, 3, 4], luck(seed));
      while (!digOver(d)) {
        const tiles = d.cracks.map((_, i) => i);
        const glint = tiles.find((i) => glints(d, i));
        const whole = tiles.filter((i) => d.cracks[i] === 0);
        const best = whole.filter((i) => beside(i).filter((b) => d.cracks[b] === 0).length >= 3);
        const from = best.length ? best : whole.length ? whole : tiles.filter((i) => d.cracks[i]! < OPEN);
        d = hit(d, glint ?? from[Math.floor(mind() * from.length)]!);
      }
      return uncovered(d).length / 5;
    });
    near(kept);
  });

  it("Chop Chop: someone who misses one branch in fifty chops keeps about 9 in 10", () => {
    const kept = share((seed) => {
      const mind = luck(seed + 9999);
      let t = newTree(5, luck(seed));
      while (!chopOver(t)) {
        const safe: Side = t.branches[t.chopped] === "left" || t.branches[t.chopped + 1] === "left" ? "right" : "left";
        t = chop(t, mind() < 0.02 ? (safe === "left" ? "right" : "left") : safe);
      }
      return [0, 1, 2, 3, 4].filter((go) => t.chopped >= woodAt(go)).length / 5;
    });
    near(kept);
  });
});
