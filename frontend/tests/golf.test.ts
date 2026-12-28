import { balance } from "@shared/balance";
import { describe, expect, it } from "vitest";
import { COURSES, type Course, HEIGHT, SEASONS, WIDTH, wayFrom } from "../src/golf/courses";
import { GOLF, type GolfPlay, SKILL, courseOf, isDone, lieFor, shotOf, totalOf, villagerAim, winnersOf } from "../src/golf/game";
import { type Lie, hazardAt, onHazard, rollOut, shoot, step } from "../src/golf/physics";
import { VILLAGERS } from "../src/rooms/villagers";

const ALL = SEASONS.flatMap((s) => COURSES[s]);
const FIRST = COURSES.spring[0]!;
const start = (seats: readonly string[]) => GOLF.start(seats, {}, () => 0);

// Covers docs/design/golf.md: its rules, its courses and its villagers.

const G = balance.golf;
const UP = -Math.PI / 2;
/** The same "random" numbers each time. */
function dice(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Bare grass, with only what a test adds. */
const course = (more: Partial<Course> = {}): Course => ({ season: "spring", tee: { x: 150, y: 350 }, hole: { x: 150, y: 50 }, fences: [], blocks: [], smash: "pot", things: [], hazards: [], way: [], ...more });
const lie = (x: number, y: number, more: Record<string, [number, number]> = {}): Lie => ({ balls: Object.fromEntries(Object.entries({ a: [x, y] as const, ...more }).map(([k, [bx, by]]) => [k, { x: bx, y: by, in: false }])), broken: [] });
const end = (c: Course, from: Lie, angle: number, power: number) => rollOut(c, from, "a", angle, power).end;
/** A shot that goes nowhere, or straight in. */
const dud = (play: GolfPlay) => ({ angle: 0, power: 0, seconds: 0, ...lieFor(play, play.turn!) });
const sunk = (play: GolfPlay) => ({ ...dud(play), balls: { ...lieFor(play, play.turn!).balls, [play.turn!]: { ...courseOf(play).hole, in: true } } });
const go = (play: GolfPlay, move: (p: GolfPlay) => unknown) => GOLF.move(play, play.turn!, move(play))!;

describe("GOLF-1 to GOLF-4: a game", () => {
  it("GOLF-1, GOLF-2: turns go round, whoever is in sits out, and the first shooter moves along each hole", () => {
    let p = start(["a", "b", "c"]);
    expect([p.hole, p.turn]).toEqual([0, "a"]);
    p = go(p, dud);
    p = go(p, sunk);
    p = go(p, dud);
    p = go(p, dud);
    expect(p.turn).toBe("c");
    p = go(p, sunk);
    p = go(p, sunk);
    expect([p.hole, p.turn, p.balls, p.shots]).toEqual([1, "b", {}, {}]);
    expect(SEASONS.map((_, hole) => courseOf({ ...p, hole }).season)).toEqual(["spring", "summer", "fall", "winter"]);
  });
  it("GOLF-1: each season's course is one of its 4, each as likely, and stays the same all game", () => {
    for (const s of SEASONS) expect(COURSES[s]).toHaveLength(4);
    const rolls = [0, 0.3, 0.6, 0.99];
    const p = GOLF.start(["a", "b"], {}, () => rolls.shift()!);
    expect(p.picked).toEqual([0, 1, 2, 3]);
    let now = p;
    while (now.turn) {
      expect(courseOf(now)).toBe(COURSES[SEASONS[now.hole]!][now.hole]);
      now = go(now, sunk);
    }
    const random = dice(4);
    const seen = [0, 0, 0, 0];
    for (let i = 0; i < 400; i++) seen[GOLF.start(["a"], {}, random).picked[2]!]!++;
    for (const n of seen) expect(n).toBeGreaterThan(70);
  });
  it("GOLF-2, GOLF-3: 8 shots at most, and one that isn't in scores 9; the lowest total wins, ties share it", () => {
    expect(G.maxShots).toBe(8);
    let p = start(["a", "b"]);
    p = go(p, sunk);
    for (let i = 0; i < 8; i++) p = go(p, dud);
    expect(p.scores).toEqual({ a: [1], b: [9] });
    while (p.turn) p = go(p, sunk);
    expect([totalOf(p, "a"), totalOf(p, "b"), winnersOf(p)]).toEqual([4, 12, ["a"]]);
    let tie = start(["a", "b"]);
    while (tie.turn) tie = go(tie, sunk);
    expect(winnersOf(tie)).toEqual(["a", "b"]);
  });
  it("GOLF-4: a ball comes onto the tee on its first turn, and stays where it stops", () => {
    let p = start(["a", "b"]);
    expect(p.balls).toEqual({});
    expect(lieFor(p, "a").balls.a).toEqual({ ...FIRST.tee, in: false });
    p = go(p, () => shotOf(p, "a", UP + 0.9, 0.3));
    const stopped = p.balls.a!;
    expect(stopped.y).toBeLessThan(FIRST.tee.y);
    p = go(p, dud);
    expect(lieFor(p, "a").balls.a).toEqual(stopped);
  });
  it("GOLF-7: a turn that ran out is a shot", () => {
    const p = GOLF.pass(start(["a", "b"]), "a");
    expect([p.turn, p.shots]).toEqual(["b", { a: 1 }]);
    expect(GOLF.pass(p, "a")).toBe(p);
    expect(GOLF.turnSeconds).toBe(20);
  });
  it("GOLF-8: someone leaving takes their ball; the game goes on, whoever's turn it was", () => {
    let p = start(["a", "b", "c"]);
    p = go(p, dud);
    const gone = GOLF.leave(p, "b");
    expect([gone.turn, gone.order]).toEqual(["c", ["a", "c"]]);
    const other = GOLF.leave(p, "a");
    expect([other.turn, Object.keys(other.balls)]).toEqual(["b", []]);
    expect(GOLF.leave(p, "nobody")).toBe(p);
    let last = start(["a", "b"]);
    last = go(last, sunk);
    expect(GOLF.leave(last, "b")).toMatchObject({ hole: 1, order: ["a"], turn: "a" });
  });
  it("a move that isn't theirs, or isn't one, is refused", () => {
    const p = start(["a", "b"]);
    const good = dud(p);
    for (const bad of [null, {}, { ...good, angle: NaN }, { ...good, balls: {} }, { ...good, balls: { a: { x: 1, y: "2", in: false } } }, { ...good, broken: null }]) expect(GOLF.move(p, "a", bad)).toBeNull();
    expect(GOLF.move(p, "b", good)).toBeNull();
  });
});

describe("GOLF-6, GOLF-10, GOLF-11: how a ball rolls", () => {
  it("harder goes further, and it stops by itself", () => {
    const far = (power: number) => 350 - end(course({ hole: { x: 40, y: 40 } }), lie(150, 350), UP, power).balls.a!.y;
    expect(far(0.2)).toBeGreaterThan(5);
    expect(far(0.4)).toBeGreaterThan(far(0.2));
  });
  it("GOLF-6: slow enough it drops, too fast it rolls over", () => {
    const c = course({ hole: { x: 150, y: 300 } });
    expect(end(c, lie(150, 350), UP, 0.35).balls.a).toEqual({ x: 150, y: 300, in: true });
    const roll = shoot(c, lie(150, 350), "a", UP, 1);
    while (roll.balls[0]!.y > 285) step(roll);
    expect(roll.balls[0]!.in).toBe(false);
  });
  it("GOLF-6: balls bump, and one knocked in is in", () => {
    const c = course({ hole: { x: 150, y: 250 } });
    const { balls } = end(c, lie(150, 350, { b: [150, 300] }), UP, 0.55);
    expect(balls.b!.in).toBe(true);
    expect(balls.a!.y).toBeLessThan(350);
  });
  it("GOLF-10: fences and things turn a ball back", () => {
    for (const block of ["hay", "rock", "cow", "chicken"] as const) {
      const roll = shoot(course({ blocks: [{ what: block, x: 150, y: 250, r: 15 }] }), lie(150, 350), "a", UP, 0.8);
      while (roll.moving && !roll.events.some((e) => e.what === "bounce")) step(roll);
      expect(roll.balls[0]!.vy).toBeGreaterThan(0);
    }
    const fenced = shoot(course({ fences: [[100, 250, 200, 250]] }), lie(150, 350), "a", UP, 0.8);
    while (fenced.balls[0]!.vy <= 0) step(fenced);
    expect(fenced.balls[0]!.y).toBeGreaterThan(250);
  });
  it("GOLF-11: smashed things are gone for good, and slow the ball", () => {
    const c = course({ things: [{ x: 150, y: 280, r: 10 }], hole: { x: 40, y: 40 } });
    const hit = end(c, lie(150, 350), UP, 0.6);
    const clear = end({ ...c, things: [] }, lie(150, 350), UP, 0.6);
    expect(hit.broken).toEqual([0]);
    expect(hit.balls.a!.y).toBeGreaterThan(clear.balls.a!.y);
    expect(end(c, { ...lie(150, 350), broken: [0] }, UP, 0.6).balls.a).toEqual(clear.balls.a);
  });
  it("GOLF-11: the pond sends a ball back, soil and leaves slow it, ice hardly does", () => {
    const on = (what: "pond" | "soil" | "leaves" | "ice") => end(course({ hole: { x: 40, y: 40 }, hazards: [{ what, x: 150, y: 260, w: 120 }] }), lie(150, 350), UP, 0.4).balls.a!.y;
    const grass = end(course({ hole: { x: 40, y: 40 } }), lie(150, 350), UP, 0.4).balls.a!.y;
    expect(on("pond")).toBe(350);
    expect(on("soil")).toBeGreaterThan(grass);
    expect(on("leaves")).toBeGreaterThan(grass);
    expect(on("ice")).toBeLessThan(grass);
  });
  it("GOLF-12: a hazard ends where its picture does", () => {
    const at = { x: 100, y: 100, w: 100 };
    for (const what of ["pond", "soil", "leaves", "ice"] as const) {
      expect(onHazard(what, at, { x: 100, y: 100 })).toBe(true);
      expect(onHazard(what, at, { x: 160, y: 100 })).toBe(false);
    }
    expect(onHazard("ice", at, { x: 145, y: 100 })).toBe(true);
    expect(onHazard("pond", at, { x: 145, y: 100 })).toBe(false); // its stones aren't water
  });
  it("GOLF-13: the same shot is the same everywhere, and the ending sent is the one that counts", () => {
    const p = start(["a", "b"]);
    const shot = shotOf(p, "a", UP + 0.3, 0.7);
    expect(shotOf(p, "a", UP + 0.3, 0.7)).toEqual(shot);
    const theirs = { ...shot, balls: { a: { x: 99, y: 98, in: false } } };
    expect(GOLF.move(p, "a", theirs)!.balls.a).toEqual({ x: 99, y: 98, in: false });
    expect(GOLF.seconds(p, shot, GOLF.move(p, "a", shot)!)).toBeCloseTo(shot.seconds + 0.4);
  });
});

describe("GOLF-9: the courses", () => {
  it("everything is inside the fences, and no tee or hole is on a hazard", () => {
    expect(WIDTH / HEIGHT).toBe(3 / 4);
    for (const c of ALL) {
      for (const s of [c.tee, c.hole, ...c.blocks, ...c.things, ...c.hazards]) {
        expect(s.x).toBeGreaterThan(10);
        expect(s.x).toBeLessThan(WIDTH - 10);
        expect(s.y).toBeGreaterThan(10);
        expect(s.y).toBeLessThan(HEIGHT - 10);
      }
      expect([hazardAt(c, c.tee), hazardAt(c, c.hole)]).toEqual([null, null]);
    }
  });
  it("the way through Summer goes by its two gaps", () => {
    const summer = COURSES.summer[0]!;
    expect(wayFrom(summer, summer.tee).next).toEqual(summer.way[0]);
    expect(wayFrom(summer, { x: 200, y: 200 }).next).toEqual(summer.way[1]);
    expect(wayFrom(summer, { x: 60, y: 100 }).next).toEqual(summer.hole);
  });
});

describe("GOLF-21: no straight shot finishes a hole", () => {
  /** Aimed this near the hole, coming back off something behind it is still a straight shot. */
  const NEAR = 10;
  it.each(ALL.map((c) => [`${c.season} ${COURSES[c.season].indexOf(c) + 1}`, c] as const))("%s", (_, c) => {
    const line = Math.atan2(c.hole.y - c.tee.y, c.hole.x - c.tee.x);
    const far = Math.hypot(c.hole.y - c.tee.y, c.hole.x - c.tee.x);
    const straight: string[] = [];
    // One that touches nothing goes in only when it's aimed at the hole, so the others needn't be tried.
    for (let off = -NEAR; off <= NEAR; off += 0.25) {
      for (let power = 0.1; power <= 1.001; power += 0.02) {
        const roll = shoot(c, { balls: { a: { ...c.tee, in: false } }, broken: [] }, "a", line + (off * Math.PI) / 180, power);
        let first: { x: number; y: number } | null = null;
        while (roll.moving) {
          step(roll);
          first ??= roll.events.find((e) => e.what === "bounce") ?? null;
        }
        const behind = first && (first.x - c.tee.x) * Math.cos(line) + (first.y - c.tee.y) * Math.sin(line) > far;
        if (roll.balls[0]!.in && (!first || behind)) straight.push(`${off} degrees, ${Math.round(power * 100)}%`);
      }
    }
    expect(straight).toEqual([]);
  }, 60_000);
});

describe("GOLF-14 to GOLF-16: villagers", () => {
  /** What a villager scores, a hole, over many games. */
  const average = (who: "lola" | "gill" | "daisy") => {
    let sum = 0;
    const games = 12;
    for (let g = 1; g <= games; g++) {
      const random = dice(g);
      let p = start(["v"]);
      while (p.turn) p = GOLF.move(p, "v", GOLF.villager(p, "v", who, random).move)!;
      sum += totalOf(p, "v");
    }
    return sum / games / 4;
  };
  it("they finish holes, not very well: Lola best, then the fair ones, then the easy ones", () => {
    const [lola, gill, daisy] = [average("lola"), average("gill"), average("daisy")];
    expect(lola).toBeGreaterThan(2);
    expect(lola).toBeLessThan(gill);
    expect(gill).toBeLessThan(daisy);
    expect(daisy).toBeLessThan(7);
  }, 60_000);
  it("GOLF-14: Lola finds her way on every course", () => {
    for (const k of [0, 1, 2, 3]) {
      const sum = [0, 0, 0, 0];
      for (let g = 1; g <= 8; g++) {
        const random = dice(g);
        let p: GolfPlay = { ...start(["v"]), picked: [k, k, k, k] };
        while (p.turn) p = GOLF.move(p, "v", GOLF.villager(p, "v", "lola", random).move)!;
        p.scores.v!.forEach((n, i) => (sum[i]! += n / 8));
      }
      for (const n of sum) expect(n).toBeLessThan(6);
    }
  }, 120_000);
  it("GOLF-14: never off by more than their skill allows", () => {
    const p = start(["v"]);
    for (let i = 1; i <= 20; i++) {
      const { meant, aim } = villagerAim(p, "v", "daisy", dice(i));
      expect(Math.abs(aim.angle - meant.angle)).toBeLessThanOrEqual((G.villagers.easy.aim * Math.PI) / 180 + 1e-9);
      expect(aim.power).toBeLessThanOrEqual(1);
    }
    expect(GOLF.villager(p, "v", "daisy", dice(1)).shows).toHaveLength(3);
  });
  it("GOLF-15: one best, five fair, six easy", () => {
    const count = (skill: string) => VILLAGERS.filter((v) => SKILL[v] === skill).length;
    expect([SKILL.lola, count("best"), count("fair"), count("easy")]).toEqual(["best", 1, 5, 6]);
  });
  it("GOLF-16: with every person done, they finish the hole unseen; not before", () => {
    const who = new Map([["v", "gill"], ["w", "daisy"]] as const);
    let p = start(["me", "v", "w"]);
    p = go(p, dud);
    expect(GOLF.skip(p, who, dice(1))).toBe(p);
    p = go(p, dud);
    p = go(p, dud);
    p = go(p, sunk);
    const after = GOLF.skip(p, who, dice(1));
    expect(after.hole).toBe(1);
    expect(after.scores.me).toEqual([2]);
    expect(isDone(after, "v")).toBe(false);
  });
});
