import { balance } from "@shared/balance";
import { describe, expect, it } from "vitest";
import { FRUITS } from "../src/cart/game";
import { steady } from "../src/cart/track";
import type { Heard } from "../src/rooms/game";
import { type RacePlay, placesOf } from "../src/rooms/race";
import type { VillagerId } from "../src/rooms/villagers";
import { DASH, skillOf } from "../src/dash/game";
import { CRATE, type Danger, GOAL, LEVEL, START, seenAt } from "../src/dash/level";
import { Race } from "../src/dash/race";
import { IDLE, type Pad, type Runner, STEP, finished, isAt, lookOf, packed, run, runnerAt, unpacked } from "../src/dash/run";
import { Mind } from "../src/dash/think";

// Covers docs/design/peachy-dash.md: the level, moving, dangers, villagers and the race's rules.

const W = balance.dash;
const RIGHT: Pad = { ...IDLE, right: true };
const LEFT: Pad = { ...IDLE, left: true };
const A: Pad = { ...IDLE, jump: true };
const B: Pad = { ...IDLE, pound: true };
/** The same pad for a while. Clock 0 unless said. */
const hold = (r: Runner, pad: Pad, seconds: number, clock = 0) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) run(r, pad, clock);
  return r;
};
const standing = (x: number, y: number, more: Partial<Runner> = {}): Runner => ({ ...runnerAt(), x, y, ...more });
function play(pace: number, slips: number, seed = 1) {
  const r = runnerAt(0, pace);
  const mind = new Mind(slips, steady(seed * 7919));
  const flags: number[] = [];
  let hurts = 0;
  let t = 0;
  for (; !finished(r) && t < W.raceSeconds; t += STEP) {
    const was = r.hurt;
    run(r, mind.next(r, t), t);
    if (!was && r.hurt) hurts++;
    if (r.flags > flags.length) flags.push(t);
  }
  return { time: t, flags, hurts };
}
const indexOf = (kind: Danger["kind"]) => LEVEL.dangers.findIndex((d) => d.kind === kind);

describe("DASH-5, DASH-15: the level", () => {
  it("can be finished without a mistake in about 60 seconds, with 3 checkpoints about 15 seconds apart", () => {
    const { time, flags, hurts } = play(1, 0);
    expect(hurts).toBe(0);
    expect(time).toBeGreaterThan(54);
    expect(time).toBeLessThan(66);
    expect(flags).toHaveLength(3);
    [0, ...flags, time].slice(1).forEach((t, i) => {
      const part = t - [0, ...flags][i]!;
      expect(part).toBeGreaterThan(11);
      expect(part).toBeLessThan(19);
    });
  });
  it("DASH-12: where things are is only a question of the clock, and all four dangers are there", () => {
    expect(new Set(LEVEL.dangers.map((d) => d.kind))).toEqual(new Set(["beetle", "crow", "hay", "thorns"]));
    for (const d of LEVEL.dangers) {
      expect(seenAt(d, 12.5)).toEqual(seenAt(d, 12.5));
      if (d.kind === "thorns") expect(seenAt(d, 3)).toEqual(seenAt(d, 9));
      else expect(seenAt(d, 3)).not.toEqual(seenAt(d, 3.5));
    }
  });
  it("what walks, swoops and rolls does it smoothly, and stays in its place", () => {
    for (const d of LEVEL.dangers) {
      if (d.kind === "hay") {
        const xs = Array.from({ length: 400 }, (_, i) => seenAt(d, i / 20)).flat();
        for (const s of xs) expect(s.x + s.w / 2).toBeGreaterThanOrEqual(d.to - 80);
        expect(xs.some((s) => s.y > d.y + 100)).toBe(true); // it drops in
        continue;
      }
      for (let t = 0; t < 12; t += STEP) {
        const [a, b] = [seenAt(d, t)[0]!, seenAt(d, t + STEP)[0]!];
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(6);
      }
    }
  });
});

describe("DASH-8 to DASH-10: moving", () => {
  it("DASH-8: running gets faster the longer you go, and stopping or turning loses it", () => {
    const r = standing(START, 0);
    const soon = hold(r, RIGHT, 0.4).vx;
    expect(soon).toBeGreaterThan(W.walkSpeed * 0.9);
    const later = hold(r, RIGHT, 0.5).vx;
    expect(later).toBeGreaterThan(soon);
    expect(hold(standing(START, 0, { vx: 150 }), RIGHT, 1).vx).toBe(W.topSpeed);
    expect(hold({ ...r }, IDLE, 0.4).vx).toBe(0);
    const turned = hold({ ...r }, LEFT, 0.4);
    expect(turned.vx).toBeLessThan(0);
    expect(turned.left).toBe(true);
    // A wall too: the first step up.
    expect(hold(standing(660, 0), RIGHT, 1)).toMatchObject({ x: 682, vx: 0 });
  });
  it("DASH-9: a longer press jumps higher", () => {
    const high = (seconds: number) => {
      const r = standing(START, 0);
      let top = 0;
      for (let i = 0; i < 70; i++) {
        run(r, i / 60 < seconds ? A : IDLE, 0);
        top = Math.max(top, r.y);
      }
      expect(r).toMatchObject({ y: 0, onGround: true });
      return top;
    };
    expect(high(0.5)).toBeGreaterThan(55);
    expect(high(0.5)).toBeLessThan(70);
    expect(high(0.05)).toBeLessThan(high(0.5) * 0.6);
  });
  it("DASH-9: a press just before landing or just after an edge counts, a held one doesn't jump again", () => {
    const falling = standing(START, 14, { onGround: false, vy: -200, air: 1 });
    run(falling, A, 0);
    hold(falling, A, 0.15);
    expect(falling.vy).toBeGreaterThan(0);
    const off = standing(START, 14, { onGround: false, vy: 0, air: 0.05 });
    run(off, A, 0);
    expect(off.vy).toBeGreaterThan(0);
    const held = standing(START, 0, { before: A });
    expect(hold(held, A, 0.2).y).toBe(0);
  });
  it("DASH-10: B in the air stops, slams down and stops again; on the ground it does nothing", () => {
    const r = standing(START, 80, { onGround: false, vx: 100, air: 1 });
    run(r, B, 0);
    expect(lookOf(r)).toBe(2);
    expect(hold(r, B, 0.08)).toMatchObject({ y: 80, vx: 0 });
    hold(r, B, 0.1);
    expect(r.vy).toBe(-W.poundSpeed);
    hold(r, B, 0.12);
    expect(r).toMatchObject({ y: 0, onGround: true, pound: 0 });
    expect(hold(r, RIGHT, 0.05).vx).toBe(0);
    expect(hold(r, RIGHT, 0.3).vx).toBeGreaterThan(0);
    expect(lookOf(hold(standing(START, 0), B, 0.1))).toBe(0);
  });
  it("DASH-17: crates are solid until pounded, and those in the hill's roof hide a way under it", () => {
    const roof = LEVEL.crates.findIndex((c) => LEVEL.solids.some((s) => s.y > 0 && s.x + s.w === c.x));
    const crate = LEVEL.crates[roof]!;
    const on = standing(crate.x + CRATE / 2, crate.y);
    expect(hold(on, IDLE, 0.3).y).toBe(crate.y);
    hold(on, A, 0.2);
    run(on, IDLE, 0);
    hold(on, B, 0.8);
    expect(on.broken).toEqual([roof]);
    expect(on.y).toBe(crate.y - 78);
    // And out at the other end, hurt by nothing.
    for (let t = 0; t < 6 && on.x < crate.x + 600; t += 0.05) {
      hold(on, RIGHT, 0.05);
      expect(on.hurt).toBe(0);
    }
    expect(on.x).toBeGreaterThanOrEqual(crate.x + 600);
    // A stack is a wall.
    const stack = LEVEL.crates.find((c, i) => LEVEL.crates[i + 1]?.x === c.x)!;
    expect(hold(standing(stack.x - 8 - 1, stack.y - CRATE), RIGHT, 0.5).x).toBe(stack.x - 8);
  });
  it("DASH-17: a plank can be jumped up through and stood on, and a slab from below stops you", () => {
    const p = LEVEL.platforms[2]!;
    const r = standing(p.x + p.w / 2, p.y - 20, { onGround: false, vy: 300, air: 1 });
    expect(hold(r, IDLE, 1)).toMatchObject({ y: p.y, onGround: true });
    const slab = LEVEL.solids.find((s) => s.y > 0)!;
    const under = hold(standing(slab.x + 40, slab.y - 40), A, 0.15);
    expect(under.y).toBeLessThanOrEqual(slab.y - 26);
  });
  it("DASH-16: a phone that draws fewer frames gets just as far", () => {
    const far = (frame: number) => {
      const race = new Race({ grid: ["me"], times: {} }, "me", new Map(), 0, new Map(), 0);
      for (let t = 0; t <= 5000; t += frame) race.advance(t, RIGHT, new Map());
      return race.me.x;
    };
    expect(Math.abs(far(10) - far(100))).toBeLessThan(6);
  });
});

describe("DASH-11, DASH-13, DASH-14: dangers", () => {
  it("landing on a beetle or a crow squashes it, for you alone, and you bounce; a pound doesn't bounce", () => {
    for (const kind of ["beetle", "crow"] as const) {
      const i = indexOf(kind);
      const s = seenAt(LEVEL.dangers[i]!, 0)[0]!;
      const above = () => standing(s.x + s.w / 2, s.y + s.h + 6, { onGround: false, vy: -200, air: 1 });
      const r = hold(above(), IDLE, 0.05);
      expect(r).toMatchObject({ squashed: [i], hurt: 0 });
      expect(r.vy).toBeGreaterThan(100);
      const high = above();
      high.before = A;
      expect(hold(high, A, 0.05).vy).toBeGreaterThan(r.vy);
      const pound = hold(standing(s.x + s.w / 2, s.y + s.h + 6, { onGround: false, vy: -W.poundSpeed, pound: -1, air: 1 }), B, 0.05);
      expect(pound.squashed).toEqual([i]);
      expect(pound.vy).toBeLessThanOrEqual(0);
      // Gone now: walking there is safe.
      expect(hold(standing(s.x + s.w / 2, s.y, { squashed: [i], onGround: true }), IDLE, 0.1).hurt).toBe(0);
    }
  });
  it("touching one from the side hurts, and so do hay and thorns from above", () => {
    const beetle = seenAt(LEVEL.dangers[indexOf("beetle")]!, 0)[0]!;
    expect(hold(standing(beetle.x + 10, beetle.y), IDLE, 0.03).hurt).toBeGreaterThan(0);
    for (const kind of ["hay", "thorns"] as const) {
      const d = LEVEL.dangers[indexOf(kind)]!;
      const clock = Array.from({ length: 100 }, (_, i) => i / 10).find((t) => seenAt(d, t).some((s) => s.y < d.y + 5))!;
      const s = seenAt(d, clock).find((k) => k.y < d.y + 5)!;
      expect(hold(standing(s.x + s.w / 2, s.y + s.h + 4, { onGround: false, vy: -200, air: 1 }), IDLE, 0.05, clock).hurt).toBeGreaterThan(0);
    }
  });
  it("DASH-14: hurt is back to the last checkpoint, with everything back, and safe for a moment", () => {
    const thorns = LEVEL.dangers.find((d) => d.kind === "thorns" && d.x > LEVEL.checkpoints[0]!.x)! as { x: number; y: number };
    const r = standing(thorns.x + 20, thorns.y, { flags: 1, squashed: [1], broken: [2] });
    run(r, IDLE, 0);
    expect(lookOf(r)).toBe(3);
    hold(r, RIGHT, W.hurtSeconds + 0.02);
    expect(r).toMatchObject({ flags: 1, squashed: [], broken: [], hurt: 0 });
    expect(r.x).toBeCloseTo(LEVEL.checkpoints[0]!.x, 0);
    expect(r.safe).toBeGreaterThan(0.9);
    // Safe on the thorns too, but not for long.
    const safe = standing(thorns.x + 20, thorns.y, { safe: W.safeSeconds });
    expect(hold(safe, IDLE, W.safeSeconds - 0.1).hurt).toBe(0);
    expect(hold(safe, IDLE, 0.2).hurt).toBeGreaterThan(0);
  });
  it("a pit does it too, before any checkpoint back to the start", () => {
    const r = hold(standing(1150, 0, { onGround: false, vy: -100, air: 1 }), IDLE, 1.3);
    expect(r).toMatchObject({ x: START, y: 0, flags: 0 });
  });
  it("DASH-15: a checkpoint is passed once, in order", () => {
    const f = LEVEL.checkpoints[0]!;
    const r = hold(standing(f.x - 5, f.y), RIGHT, 0.4);
    expect(r.flags).toBe(1);
    expect(hold(r, LEFT, 1).flags).toBe(1);
  });
});

describe("DASH-18, DASH-19: villagers", () => {
  it("get through at every speed they have, unhurt or nearly", () => {
    for (const { pace } of Object.values(W.villagers)) {
      const { time, hurts } = play(pace, 0);
      expect(time).toBeLessThan(90);
      expect(hurts).toBeLessThanOrEqual(1);
    }
  });
  it("slip now and then, and still get there; Lola is fastest, then the fair ones, then the easy ones", () => {
    const usual = ({ pace, slips }: { pace: number; slips: number }) => {
      const runs = Array.from({ length: 8 }, (_, i) => play(pace, slips, i + 1));
      for (const r of runs) expect(r.time).toBeLessThan(W.raceSeconds);
      return { time: runs.reduce((n, r) => n + r.time, 0) / 8, hurts: runs.reduce((n, r) => n + r.hurts, 0) };
    };
    const [lola, gill, daisy] = (["lola", "gill", "daisy"] as const).map((who) => usual(skillOf(who, 0))) as [ReturnType<typeof usual>, ReturnType<typeof usual>, ReturnType<typeof usual>];
    expect(lola.time).toBeLessThan(gill.time);
    expect(gill.time).toBeLessThan(daisy.time);
    expect(lola.time).toBeGreaterThan(play(1, 0).time);
    expect(daisy.hurts).toBeGreaterThan(0);
  }, 30_000);
  it("two as good as each other don't run as one", () => {
    expect(skillOf("gill", 1).pace).toBeLessThan(skillOf("rocky", 0).pace);
    expect(skillOf("gill", 7).pace).toBeGreaterThan(skillOf("daisy", 0).pace);
  });
});

describe("DASH-1 to DASH-7: a race", () => {
  const { together } = DASH;
  const lola = new Map<string, VillagerId>([["lola", "lola"]]);
  it("DASH-1, DASH-4: 2 to 8 race, each with a fruit of their own", () => {
    expect(DASH.players).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(DASH.picks.options.map((o) => o.id)).toEqual([...FRUITS]);
  });
  it("DASH-6, DASH-7: ends finishSeconds after the first person, villagers get a time, the rest are placed by how far they are", () => {
    let p: RacePlay = together.tick(DASH.start(["me", "ana", "ben", "lola"], {}, () => 0), 1000, new Map(), lola);
    p = together.tick(together.report(p, "me", { ms: 70_000 }, 0)!, 75_000, new Map(), lola);
    expect(p.ends).toBe(75_000 + 30_000);
    const at = (x: number): Heard => ({ at: [x, 0, 100, 0, 0, 0, 1, 100], when: 0 });
    p = together.tick(p, p.ends!, new Map([["ana", at(3000)], ["ben", at(5000)], ["lola", at(GOAL - 146)]]), lola);
    expect(together.over(p)).toBe(true);
    expect(placesOf(p).map((x) => x.seat)).toEqual(["me", "lola", "ben", "ana"]);
    expect(p.times.lola! / 1000).toBeGreaterThan(100.9);
    expect(p.times.lola! / 1000).toBeLessThan(101.5);
    // Not heard of at all: the whole way.
    const alone = together.tick(together.report(together.tick(DASH.start(["me", "lola"], {}, () => 0), 0, new Map(), lola), "me", { ms: 9 }, 0)!, 9, new Map(), lola);
    expect(alone.times.lola! / 1000).toBeGreaterThan(58);
    expect(alone.times.lola! / 1000).toBeLessThan(70);
  });
  it("DASH-2, DASH-3: nobody's phone needs to know of anybody: two in one place change nothing", () => {
    const alone = new Race({ grid: ["me"], times: {} }, "me", new Map(), 0, new Map(), 0);
    const crowd = new Race({ grid: ["me", "ana", "lola"], times: {} }, "me", new Map([["lola", { pace: 1, slips: 0 }]]), 0, new Map(), 0, () => 1);
    for (let t = 0; t < 9000; t += 16) {
      const heard = new Map<string, Heard>([["ana", { at: packed(alone.me, 1), when: t }]]);
      alone.advance(t, RIGHT, heard);
      crowd.advance(t, RIGHT, heard);
      expect(crowd.me).toEqual(alone.me);
    }
    expect(crowd.villagers[0]!.runner.squashed).not.toBe(crowd.me.squashed);
    expect(crowd.ghosts(() => true).map((g) => g.seat)).toEqual(["ana", "lola"]);
    expect(crowd.ghosts((s) => s !== "ana").map((g) => g.seat)).toEqual(["lola"]);
    expect(Object.keys(crowd.here())).toEqual(["me", "lola"]);
    expect([crowd.farOf("me"), crowd.farOf("nobody")]).toEqual([crowd.me.x, 0]);
  });
  it("DASH-6: nobody moves before Go, and a finish is timed on this phone", () => {
    const race = new Race({ grid: ["me", "lola"], times: {} }, "me", new Map([["lola", { pace: 1, slips: 0 }]]), 0, new Map(), 0, () => 1);
    for (let t = 0; t < W.countSeconds * 1000; t += 50) race.advance(t, RIGHT, new Map());
    expect(race.me.x).toBe(START);
    const mind = new Mind(0, () => 1);
    let clock = 0;
    for (let t = 3000; t < 70_000; t += STEP * 1000) {
      race.advance(t, mind.next(race.me, clock), new Map());
      clock = race.clock;
    }
    expect(race.times.get("lola")).toBeGreaterThan(54);
    expect(race.times.get("lola")).toBeLessThan(66);
    expect(race.villagers[0]!.runner.x).toBeLessThan(LEVEL.end);
  });
  it("DASH-15, ROOM-29: a phone that slept stands where it stood; one that was closed is at its last checkpoint", () => {
    const race = new Race({ grid: ["me"], times: {} }, "me", new Map(), 0, new Map(), 0);
    for (let t = 0; t < 5000; t += 16) race.advance(t, RIGHT, new Map());
    const { x } = race.me;
    race.advance(25_000, IDLE, new Map());
    expect(race.clock).toBeCloseTo(22, 1);
    expect(Math.abs(race.me.x - x)).toBeLessThan(4);
    const heard = new Map<string, Heard>([["me", { at: [4000, 0, 0, 0, 1, 0, 1, 20], when: 0 }]]);
    const again = new Race({ grid: ["me"], times: {} }, "me", new Map(), 0, heard, 40_000);
    expect(again.me).toMatchObject({ x: LEVEL.checkpoints[0]!.x, flags: 1 });
    expect(again.clock).toBeCloseTo(37, 1);
    expect(new Race({ grid: ["me"], times: { me: 61000 } }, "me", new Map(), 0, heard, 90_000).times.get("me")).toBe(61);
  });
  it("ROOM-28: ghosts glide between the times they're heard, and are at a checkpoint at once", () => {
    const race = new Race({ grid: ["me", "ana"], times: {} }, "me", new Map(), 0, new Map(), 0);
    const ana = runnerAt();
    const heard = new Map<string, Heard>();
    let before: number | null = null;
    let worst = 0;
    for (let i = 0; i < 180; i++) {
      const t = 3000 + i * STEP * 1000;
      run(ana, { ...RIGHT, jump: i % 50 > 20 && i % 50 < 40 }, 0);
      if (i % 6 === 0) heard.set("ana", { at: packed(ana, i / 60), when: t });
      race.advance(t, IDLE, heard);
      const g = race.ghosts(() => true)[0]!;
      if (before !== null && i > 20) worst = Math.max(worst, Math.abs(g.x - before));
      if (i > 20) expect(Math.hypot(g.x - ana.x, g.y - ana.y)).toBeLessThan(30);
      before = g.x;
    }
    expect(worst).toBeLessThan(8);
    heard.set("ana", { at: packed(runnerAt(2), 3), when: 6000 });
    race.advance(6000, IDLE, heard);
    expect(race.farOf("ana")).toBeCloseTo(LEVEL.checkpoints[1]!.x, 0);
  });
  it("a place between phones is eight numbers with a real checkpoint, and nothing else is taken", () => {
    const at = packed(standing(500, 12, { left: true, flags: 2 }), 7.123);
    expect(isAt(JSON.parse(JSON.stringify(at)))).toBe(true);
    expect(unpacked(at)).toMatchObject({ x: 500, y: 12, left: true, flags: 2, clock: 7.12 });
    for (const bad of [null, [], [1, 2], [1, 2, 3, 4, 5, 6, 9, 8], [1, 2, 3, 4, 5, 6, 1.5, 8], [1, 2, 3, 4, 5, 6, "1", 8], [NaN, 2, 3, 4, 5, 6, 1, 8]]) expect(isAt(bad)).toBe(false);
  });
});
