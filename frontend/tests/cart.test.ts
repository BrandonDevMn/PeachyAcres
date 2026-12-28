import { balance } from "@shared/balance";
import { describe, expect, it } from "vitest";
import { type Cart, STEP, type Wheel, backAt, bump, cartOn, drive, finished, isAt, lapOf, look, packed, turnTo, unpacked } from "../src/cart/drive";
import { CART, type CartPlay, FRUITS, paceOf, placesOf } from "../src/cart/game";
import { Race } from "../src/cart/race";
import { LAP, LINE, PART, ROAD, TREES, headingAt, nearest, pointAt, steady } from "../src/cart/track";
import type { Heard } from "../src/rooms/game";
import { VILLAGERS, type VillagerId } from "../src/rooms/villagers";

// Covers docs/design/peachy-cart.md: the track, driving, the race and its rules.

const C = balance.cart;
const GAS: Wheel = { steer: 0, gas: true, brake: false };
const OFF: Wheel = { steer: 0, gas: false, brake: false };
const together = CART.together;
const drives = (c: Cart, wheel: Wheel, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) drive(c, wheel);
  return c;
};
/** A cart standing on the road at a point of the line. */
const standing = (i: number): Cart => {
  const c = cartOn(0, "me");
  Object.assign(c, { ...pointAt(i), heading: headingAt(i), parts: Math.floor(i / PART) });
  return drives(c, OFF, 0.02);
};
/** Someone who only holds gas and presses left or right: no better than that. */
const plain = (c: Cart, clock: number): Wheel => {
  const { steer } = look({ ...c, lane: 0 }, clock);
  return { steer: Math.abs(steer) < 0.35 ? 0 : Math.sign(steer), gas: true, brake: false };
};
function wholeRace(seed: number, who: readonly VillagerId[], withPlayer: boolean) {
  const random = steady(seed);
  const seats = withPlayer ? ["me", ...who.slice(0, 7)] : who.slice(0, 8);
  const play = CART.start(seats, {}, random);
  const carts = play.grid.map((s, i) => cartOn(i, s, s === "me" ? 1 : paceOf(s as VillagerId)));
  const times: Record<string, number> = {};
  for (let t = STEP; t < 120 && Object.keys(times).length < carts.length; t += STEP) {
    for (const c of carts) {
      drive(c, c.seat === "me" ? plain(c, t) : look(c, t, carts));
      if (finished(c)) times[c.seat] ??= t;
    }
    carts.forEach((a, i) => carts.slice(i + 1).forEach((b) => bump(a, b)));
  }
  return times;
}
const first = (times: Record<string, number>) => Object.keys(times).sort((a, b) => times[a]! - times[b]!)[0]!;

describe("the orchard", () => {
  it("is a closed loop of even points, and no tree stands on or right at the road", () => {
    expect(LAP % 8).toBe(0);
    for (let i = 0; i < LAP; i++) expect(Math.hypot(pointAt(i + 1).x - pointAt(i).x, pointAt(i + 1).y - pointAt(i).y)).toBeLessThan(60);
    expect(pointAt(-1)).toBe(LINE.at(-1));
    expect(TREES.length).toBeGreaterThan(30);
    for (const t of TREES) expect(nearest(t.x, t.y).away).toBeGreaterThan(ROAD / 2 + 15);
  });
});

describe("CART-1 to CART-5: a race", () => {
  it("CART-1, CART-2: 2 to 8 race, each with a fruit of their own", () => {
    expect(CART.players).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(CART.picks.options.map((o) => o.id)).toEqual([...FRUITS]);
    expect(FRUITS).toHaveLength(8);
  });
  it("CART-4: the grid is random, everyone on it once, behind the line and apart", () => {
    const seats = [...VILLAGERS.slice(0, 8)];
    const grids = [1, 2, 3, 4].map((s) => CART.start(seats, {}, steady(s * 99991)).grid);
    for (const g of grids) expect([...g].sort()).toEqual([...seats].sort());
    expect(new Set(grids.map((g) => g.join())).size).toBeGreaterThan(1);
    const carts = grids[0]!.map((s, i) => cartOn(i, s));
    for (const [i, a] of carts.entries()) {
      expect(a).toMatchObject({ onRoad: true, parts: -1 });
      expect(a.far).toBeLessThan(0);
      for (const b of carts.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(C.reach);
    }
  });
  it("CART-3, CART-14: over many races every villager finishes, Lola wins most, and a plain driver can win", () => {
    const won: Record<string, number> = {};
    let mine = 0;
    let longest = 0;
    for (let s = 1; s <= 12; s++) {
      // A different seven each time.
      const town = VILLAGERS.filter((v) => v !== "lola").map((_, i, all) => all[(i + s) % all.length]!);
      const alone = wholeRace(s * 7919, ["lola", ...town], false);
      expect(Object.keys(alone)).toHaveLength(8);
      longest = Math.max(longest, ...Object.values(alone));
      won[first(alone)] = (won[first(alone)] ?? 0) + 1;
      if (first(wholeRace(s * 104729, ["lola", ...town], true)) === "me") mine++;
    }
    const { lola = 0, ...others } = won;
    expect(lola).toBeGreaterThan(Math.max(0, ...Object.values(others)));
    expect(mine).toBeGreaterThan(0);
    expect(longest).toBeLessThan(90);
  }, 60_000);
  it("CART-14: a villager steers around a slower cart in front", () => {
    const c = Object.assign(standing(60), { speed: 100 });
    const ahead = { x: c.x + Math.cos(c.heading) * 20, y: c.y + Math.sin(c.heading) * 20, speed: 20 };
    expect(Math.abs(look(c, 0, [ahead]).steer - look(c, 0).steer)).toBeGreaterThan(0.1);
    expect(look(c, 0, [{ ...ahead, x: c.x - 200 }])).toEqual(look(c, 0));
  });
  it("CART-14: Lola is fastest, then the fair ones, then the easy ones, all slower than people", () => {
    expect(paceOf("lola")).toBeGreaterThan(paceOf("gill"));
    expect(paceOf("gill")).toBeGreaterThan(paceOf("daisy"));
    expect(paceOf("lola")).toBeLessThan(1);
  });
  it("CART-5: the lowest time wins, and equal times share the place", () => {
    const play: CartPlay = { grid: ["a", "b", "c", "d"], times: { a: 61000, b: 60000, c: 61000 }, far: { d: 12 }, began: 0, ends: null, over: true };
    expect(placesOf(play).map((p) => [p.seat, p.place])).toEqual([["b", 1], ["a", 2], ["c", 2], ["d", 4]]);
  });
});

describe("CART-6, CART-7: how it ends", () => {
  const start = () => CART.start(["me", "ana", "lola"], {}, () => 0);
  const nobody = new Map<string, VillagerId>([["lola", "lola"]]);
  const began = () => together.tick(start(), 1000, new Map(), nobody);
  const say = (p: CartPlay, seat: string, ms: number, now = 2000) => together.report(p, seat, { ms }, now);
  it("a finish counts once, for someone in the race, and only a real time", () => {
    const p = say(began(), "me", 61234.4)!;
    expect(p.times).toEqual({ me: 61234 });
    expect(say(p, "me", 5)).toBeNull();
    expect(say(p, "bob", 5)).toBeNull();
    for (const word of [null, {}, { ms: "5" }, { ms: -1 }, { ms: Infinity }]) expect(together.report(p, "ana", word, 0)).toBeNull();
  });
  it("ends once every person is in, and a villager still driving gets the time they would have had", () => {
    let p = say(say(began(), "me", 60000)!, "ana", 61000)!;
    p = together.tick(p, 70_000, new Map(), nobody);
    expect(together.over(p)).toBe(true);
    expect(p.times.lola! / 1000).toBeGreaterThan(50);
    expect(p.times.lola! / 1000).toBeLessThan(75);
    expect(together.tick(p, 80_000, new Map(), nobody)).toBe(p);
    expect(together.report(p, "lola", { ms: 1 }, 0)).toBeNull();
    // Nearly there when it ended: hardly more than the clock.
    const cart = Object.assign(standing(LAP - 6), { parts: 3 * 8 - 1, speed: 110 });
    const heard = new Map<string, Heard>([["lola", { at: packed(cart, 64), when: 0 }]]);
    const near = together.tick(say(say(began(), "me", 60000)!, "ana", 61000)!, 70_000, heard, nobody);
    expect(near.times.lola!).toBeGreaterThan(64_000);
    expect(near.times.lola!).toBeLessThan(66_000);
  });
  it("ends finishSeconds after the first person, and the rest are placed by how far they are", () => {
    const grid = ["me", "ana", "ben", "cat"];
    let p = together.tick(CART.start(grid, {}, () => 0), 1000, new Map(), new Map());
    p = together.tick(say(p, "me", 60000)!, 10_000, new Map(), new Map());
    expect(p.ends).toBe(10_000 + C.finishSeconds * 1000);
    expect(together.tick(p, p.ends! - 1, new Map(), new Map())).toBe(p);
    const heard = new Map<string, Heard>([["ana", { at: [0, 0, 0, 0, 0, 1, 90, 60], when: 0 }], ["ben", { at: [0, 0, 0, 0, 0, 4, 230, 60], when: 0 }]]);
    p = together.tick(p, p.ends!, heard, new Map());
    expect(p.over).toBe(true);
    expect(placesOf(JSON.parse(JSON.stringify(p)) as CartPlay).map((x) => [x.seat, x.ms])).toEqual([["me", 60000], ["ben", null], ["ana", null], ["cat", null]]);
  });
  it("a villager's finish doesn't hurry anyone, and nobody races past raceSeconds", () => {
    const p = together.tick(say(began(), "lola", 60000)!, 65_000, new Map(), nobody);
    expect(p.ends).toBeNull();
    const last = 1000 + (C.countSeconds + C.raceSeconds) * 1000;
    expect(together.tick(p, last - 1, new Map(), nobody).over).toBe(false);
    expect(together.tick(p, last, new Map(), nobody).over).toBe(true);
  });
  it("CART-7: whoever leaves is out of it", () => {
    expect(CART.leave(say(began(), "ana", 9)!, "ana")).toMatchObject({ times: {} });
    expect(CART.leave(began(), "ana").grid).not.toContain("ana");
  });
});

describe("CART-8 to CART-13: driving", () => {
  it("CART-8: gas goes, brake stops and then backs up, and the wheel turns", () => {
    const c = drives(standing(10), GAS, 1.5);
    expect(c.speed).toBeGreaterThan(80);
    const slower = drives({ ...c }, OFF, 0.5).speed;
    expect(slower).toBeLessThan(c.speed);
    const braked = drives({ ...c }, { ...OFF, brake: true }, 0.5).speed;
    expect(braked).toBeLessThan(slower);
    expect(drives({ ...c }, { ...OFF, brake: true }, 3).speed).toBe(-C.backSpeed);
    expect(drives(drives({ ...c }, { ...OFF, brake: true }, 3), OFF, 1).speed).toBeCloseTo(0, 5);
    expect(turnTo(drives({ ...c }, { ...GAS, steer: 1 }, 0.4).heading - c.heading)).toBeGreaterThan(0.2);
    expect(turnTo(drives({ ...c }, { ...GAS, steer: -1 }, 0.4).heading - c.heading)).toBeLessThan(-0.2);
  });
  it("CART-9: grass slows it, and a tree stops it", () => {
    const c = Object.assign(standing(10), { x: 512, y: 600 }); // the middle of the loop
    expect(drives(c, { ...GAS, steer: 1 }, 6).speed).toBeLessThan(C.topSpeed * C.grass * 1.02);
    const tree = TREES[0]!;
    const at = Object.assign(standing(10), { x: tree.x - 30, y: tree.y, heading: 0 });
    drives(at, GAS, 3);
    expect(Math.hypot(at.x - tree.x, at.y - tree.y)).toBeGreaterThanOrEqual(C.treeReach - 0.01);
    expect(at.x).toBeLessThan(tree.x);
  });
  it("CART-10: carts that touch are pushed apart and lose a little speed", () => {
    const a = Object.assign(standing(10), { x: 0, y: 0, heading: 0, speed: 100 });
    const b = Object.assign(standing(10), { x: 8, y: 0, heading: 0, speed: 50 });
    bump(a, b);
    expect(b.x - a.x).toBeCloseTo(C.reach);
    expect(a.speed).toBeCloseTo(100 * C.bump);
    expect(b.pushX).toBeGreaterThan(0);
    expect(a.pushX).toBeLessThan(0);
    const before = { ...a };
    bump(a, b);
    expect(a.speed).toBe(before.speed); // apart already
  });
  it("CART-11: only a cart this phone drives moves", () => {
    const a = Object.assign(standing(10), { x: 0, y: 0, heading: 0, speed: 100 });
    const b = Object.assign(standing(10), { x: 8, y: 0, heading: 0, speed: 50 });
    const other = { ...b };
    bump(a, b, true, false);
    expect(b).toEqual(other);
    expect(a.x).toBeLessThan(0);
  });
  it("CART-12: a lap needs its eight parts in order, so cutting across doesn't count", () => {
    const c = cartOn(0, "me");
    let clock = 0;
    while (c.parts < 8 && clock < 60) drive(c, look(c, (clock += STEP)));
    expect(c.parts).toBe(8);
    expect(lapOf(c)).toBe(2);
    expect(lapOf({ far: -20 })).toBe(1);
    expect(lapOf({ far: 9999 })).toBe(C.laps);
    // Across the grass from the first part to the fifth.
    Object.assign(c, pointAt(4 * PART + 5), { heading: headingAt(4 * PART + 5), speed: 0 });
    const far = c.far;
    drives(c, OFF, 0.7);
    expect(c.parts).toBe(8);
    expect(c.far).toBeLessThanOrEqual(far + 1);
    expect(c.skipped).toBeGreaterThan(0.6);
    // Driving the wrong way says so, and gains nothing.
    const back = Object.assign(standing(30), { heading: headingAt(30) + Math.PI, speed: 60 });
    drive(back, GAS);
    expect(back.backward).toBe(true);
    expect(standing(30).backward).toBe(false);
  });
  it("CART-13: a phone that draws fewer frames drives just as far", () => {
    const far = (frame: number) => {
      const race = new Race(CART.start(["me", "x"], {}, () => 0), "me", new Map(), 0, new Map(), 0);
      for (let t = 0; t <= 9000; t += frame) race.advance(t, GAS, new Map(), () => true);
      return race.mine[0]!;
    };
    expect(far(16)).toMatchObject({ parts: far(120).parts });
    expect(Math.abs(far(16).x - far(120).x)).toBeLessThan(5);
    expect(Math.abs(far(16).y - far(120).y)).toBeLessThan(5);
  });
});

describe("one phone's part of the race", () => {
  const play = CART.start(["me", "lola", "ana"], {}, () => 0); // in that order on the grid
  const all = () => true;
  it("CART-4: nobody moves before Go", () => {
    const race = new Race(play, "me", new Map([["lola", 0.98]]), 0, new Map(), 0);
    const { x, y } = race.mine[0]!;
    for (let t = 0; t < C.countSeconds * 1000; t += 50) race.advance(t, GAS, new Map(), all);
    expect(race.clock).toBeLessThan(0);
    expect(race.mine[0]).toMatchObject({ x, y });
    expect(race.mine.map((c) => c.seat)).toEqual(["me", "lola"]);
    expect(race.others.map((c) => c.seat)).toEqual(["ana"]);
    race.advance(C.countSeconds * 1000 + 200, GAS, new Map(), all);
    expect(race.mine[0]!.speed).toBeGreaterThan(0);
  });
  it("CART-5: times its own player and the villagers it drives, and goes on driving them after", () => {
    const race = new Race({ ...play, grid: ["me", "lola"] }, "me", new Map([["lola", 0.98]]), 0, new Map(), 0);
    let wheel = GAS;
    for (let t = 0; t < 100_000; t += 50) {
      race.advance(t, wheel, new Map(), all);
      wheel = plain(race.mine[0]!, race.clock);
    }
    expect(race.time).toBeGreaterThan(50);
    expect(race.time).toBeLessThan(80);
    expect(race.times.get("lola")).toBeGreaterThan(50);
    expect(race.mine[0]!.speed).toBeGreaterThan(50);
  });
  it("ROOM-28: the others go smoothly between the times they're heard, and a little way on", () => {
    const race = new Race(play, "me", new Map(), 0, new Map(), 0);
    const ana = standing(20);
    const heard = new Map<string, Heard>();
    let worst = 0;
    let before: { x: number; y: number } | null = null;
    for (let t = 3000; t < 8000; t += 1000 / 60) {
      drive(ana, look(ana, t / 1000));
      // Heard about six times a second, and late.
      if (Math.floor(t / 160) !== Math.floor((t - 1000 / 60) / 160)) heard.set("ana", { at: packed(ana, t / 1000), when: t });
      race.advance(t, OFF, heard, all);
      const o = race.others.find((c) => c.seat === "ana")!;
      if (before && t > 4000) worst = Math.max(worst, Math.hypot(o.x - before.x, o.y - before.y));
      before = { x: o.x, y: o.y };
      if (t > 4000) expect(Math.hypot(o.x - ana.x, o.y - ana.y)).toBeLessThan(14);
    }
    expect(worst).toBeLessThan(5); // full speed is 2 a frame
    // Gone quiet: it stops soon.
    const ana2 = () => race.others.find((c) => c.seat === "ana")!;
    const at = { ...ana2() };
    for (let t = 8000; t < 12000; t += 16) race.advance(t, OFF, heard, all);
    expect(Math.hypot(ana2().x - at.x, ana2().y - at.y)).toBeLessThan(100);
    expect(ana2().speed).toBe(0);
  });
  it("ROOM-29: a phone that slept finds its cart where it stood, with the clock run on", () => {
    const race = new Race(play, "me", new Map(), 0, new Map(), 0);
    for (let t = 0; t < 6000; t += 16) race.advance(t, GAS, new Map(), all);
    const { x, y } = race.mine[0]!;
    race.advance(26_000, OFF, new Map(), all);
    expect(race.clock).toBeCloseTo(23, 1);
    expect(Math.hypot(race.mine[0]!.x - x, race.mine[0]!.y - y)).toBeLessThan(3);
    // And one that was closed.
    const heard = new Map<string, Heard>([["me", { at: packed(race.mine[0]!, 3), when: 6000 }]]);
    const again = new Race(play, "me", new Map(), 0, heard, 40_000);
    expect(again.clock).toBeCloseTo(37, 1);
    expect(again.mine[0]!.x).toBeCloseTo(x, 0);
    expect(new Race({ ...play, times: { me: 61000 } }, "me", new Map(), 0, heard, 90_000).time).toBe(61);
  });
  it("CART-7: a cart whose player left goes", () => {
    const race = new Race(play, "me", new Map([["lola", 1]]), 0, new Map(), 0);
    race.advance(10, OFF, new Map(), (s) => s === "me");
    expect(race.everyone.map((c) => c.seat)).toEqual(["me"]);
  });
  it("a place between phones is eight numbers, and nothing else is taken", () => {
    const c = drives(standing(20), GAS, 1);
    const at = packed(c, 12.345);
    expect(isAt(JSON.parse(JSON.stringify(at)))).toBe(true);
    expect(unpacked(at)).toMatchObject({ parts: c.parts, clock: 12.35 });
    for (const bad of [null, "x", [], [1, 2, 3], [1, 2, 3, 4, 5, 6, 7, null], [1, 2, 3, 4, 5, 6, 7, NaN]]) expect(isAt(bad)).toBe(false);
    const d = cartOn(3, "me");
    backAt(d, at);
    expect(d.speed).toBe(0);
    expect(d.x).toBeCloseTo(c.x, 0);
  });
});
