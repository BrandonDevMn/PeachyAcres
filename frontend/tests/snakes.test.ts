import { balance } from "@shared/balance";
import { describe, expect, it } from "vitest";
import { GARDEN_SNAKES } from "../src/snakes/game";
import { Body, DOT, STEP, isAt, radiusOf, reachOf, turnTo } from "../src/snakes/body";
import { Field, KINDS, type News, type Snake } from "../src/snakes/field";
import { cornerOf, hungry, seen } from "../src/snakes/paint";
import { Part } from "../src/snakes/part";
import { World } from "../src/snakes/world";
import type { At, Heard } from "../src/rooms/game";
import type { VillagerId } from "../src/rooms/villagers";

// Covers docs/design/garden-snakes.md: moving, crops, crashing, and what the host's phone tells the others.

const S = balance.snakes;
const STILL = { want: null, fast: false };
const none = new Map<string, Heard>();
/** The same numbers every time. */
function dice(seed = 1) {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}
const NOBODY = new Map<string, VillagerId>();
function world(seats: string[], villagers: Map<string, VillagerId> = NOBODY) {
  const w = new World("me", dice());
  w.room(seats, villagers);
  for (const s of seats) if (!villagers.has(s)) w.start(s);
  w.room(seats, villagers);
  return w;
}
const snake = (w: { field: Field }, seat: string): Snake => w.field.snakes.get(seat)!;
/** Puts a snake somewhere, past its first safe moments. */
function put(w: World, seat: string, x: number, y: number, angle: number, len = 10) {
  const s = snake(w, seat);
  Object.assign(s, { len, safe: 0, body: new Body(x, y, angle, len) });
  s.shown = s.body.along;
  w["exact"].set(seat, len);
  return s;
}
const clearCrops = (w: World) => {
  for (const [id, c] of w.field.crops) if (c.x > 100 || c.y > 100) w.field.crops.set(id, { ...c, x: 50, y: 50 });
};
const run = (w: World, seconds: number, hand: { want: number | null; fast: boolean } = STILL) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) w.advance(STEP, hand, none);
};

describe("moving", () => {
  it("SNAKE-5: never stops, goes straight with nothing held, and turns no faster than it can, the short way", () => {
    const b = new Body(800, 800, 0, 10);
    for (let i = 0; i < 60; i++) b.step(null, false);
    expect(b.x).toBeCloseTo(800 + S.speed, 3);
    expect(b.y).toBe(800);
    for (let i = 0; i < 15; i++) b.step(-Math.PI * 0.9, false);
    expect(b.angle).toBeCloseTo((-S.turn * Math.PI) / 180 / 4, 5);
    expect(turnTo(3, -3)).toBeCloseTo(2 * Math.PI - 6);
    for (let i = 0; i < 120; i++) b.step(-1, false);
    expect(b.angle).toBeCloseTo(-1);
  });
  it("SNAKE-7: longer is thicker, up to a point, and as fast", () => {
    expect(radiusOf(S.startLength)).toBe(S.radius);
    expect(radiusOf(100)).toBeGreaterThan(S.radius);
    expect(radiusOf(9999)).toBe(S.radius * S.thickest);
  });
  it("SNAKE-6: boosting is faster, costs length and leaves crops; at the start length there is none", () => {
    const w = world(["me"]);
    put(w, "me", 300, 800, 0, 30);
    run(w, 0.1);
    clearCrops(w);
    const [x, crops] = [snake(w, "me").body.x, w.field.crops.size];
    run(w, 2.02, { want: null, fast: true });
    expect(Math.abs(snake(w, "me").body.x - x - 2.02 * S.speed * S.boost)).toBeLessThan(8);
    expect(snake(w, "me").len).toBe(30 - 2 * S.boostCost);
    expect(w.field.crops.size).toBe(crops + 2 * S.boostCost);
    put(w, "me", 300, 800, 0, S.startLength);
    clearCrops(w);
    run(w, 1, { want: null, fast: true });
    expect(snake(w, "me").body.x).toBeCloseTo(300 + S.speed, 0);
    expect(snake(w, "me").len).toBe(S.startLength);
  });
  it("SNAKE-8: a phone that shows few pictures moves its snake as far", () => {
    const ways = [1 / 60, 1 / 10].map((every) => {
      const w = world(["me"]);
      put(w, "me", 300, 800, 0);
      clearCrops(w);
      for (let t = 0; t < 2 - 1e-9; t += every) w.advance(every, STILL, none);
      return snake(w, "me").body.x;
    });
    expect(Math.abs(ways[0]! - ways[1]!)).toBeLessThan(5);
  });
});

describe("SNAKE-9, SNAKE-10: crops", () => {
  it("there are always enough, of every kind the farm grows, and each adds 1", () => {
    const w = world(["me"]);
    run(w, 0.05);
    expect(w.field.crops.size).toBeGreaterThanOrEqual(S.crops);
    expect(new Set([...w.field.crops.values()].map((c) => c.kind)).size).toBe(KINDS.length);
    expect(KINDS).toEqual(["strawberry", "peach", "pumpkin", "coffee-beans", "thistle"]);
    put(w, "me", 300, 800, 0);
    clearCrops(w);
    const [a, b] = [...w.field.crops.keys()];
    w.field.crops.set(a!, { id: a!, x: 320, y: 800, kind: 0 });
    w.field.crops.set(b!, { id: b!, x: 340, y: 803, kind: 2 });
    run(w, 0.5);
    expect(snake(w, "me").len).toBe(S.startLength + 2);
    expect(w.field.crops.has(a!)).toBe(false);
    expect(w.field.crops.size).toBeGreaterThanOrEqual(S.crops);
  });
  it("a friend's phone hides what its snake touched at once, and shows it again if the host doesn't agree", () => {
    const w = world(["me", "ana"]);
    const ana = new Part("ana", null);
    ana.hear({ news: w.whole() });
    const mine = ana.mine!;
    ana.field.crops.set(999, { id: 999, x: mine.body.x + Math.cos(mine.body.angle) * 20, y: mine.body.y + Math.sin(mine.body.angle) * 20, kind: 0 });
    for (let i = 0; i < 10; i++) ana.advance(STEP, STILL, none);
    expect(ana.isBitten(999)).toBe(true);
    for (let i = 0; i < 90; i++) ana.advance(STEP, STILL, none);
    expect(ana.isBitten(999)).toBe(false);
  });
});

describe("SNAKE-11, SNAKE-12: crashing, as the host's phone sees it", () => {
  it("the head against another's side: only that one crashes", () => {
    const w = world(["me", "ana"]);
    put(w, "me", 800, 800, 0);
    put(w, "ana", 850, 840, -Math.PI / 2, 40); // going up, ahead of it
    snake(w, "ana").body = new Body(850, 760, -Math.PI / 2, 40);
    run(w, 0.5);
    expect(snake(w, "me")).toMatchObject({ alive: false, crash: { how: "snake", by: "ana" } });
    expect(snake(w, "ana")).toMatchObject({ alive: true, hits: 1 });
  });
  it("two heads: both", () => {
    const w = world(["me", "ana"]);
    put(w, "me", 800, 800, 0);
    put(w, "ana", 850, 800, Math.PI);
    run(w, 0.5);
    expect(snake(w, "me").alive).toBe(false);
    expect(snake(w, "ana").alive).toBe(false);
  });
  it("the edge, and never one's own body", () => {
    const w = world(["me"]);
    put(w, "me", 800, 800, 0, 200);
    for (let i = 0; i < 300; i++) w.advance(STEP, { want: snake(w, "me").body.angle + 1, fast: false }, none);
    expect(snake(w, "me").alive).toBe(true);
    put(w, "me", S.field - 40, 800, 0);
    run(w, 0.5);
    expect(snake(w, "me")).toMatchObject({ alive: false, crash: { how: "edge", by: null } });
  });
  it("SNAKE-13: it turns into crops where it lay, a share of its length", () => {
    const w = world(["me"]);
    run(w, 0.05);
    put(w, "me", S.field - 20, 800, 0, 100);
    clearCrops(w);
    const before = new Set(w.field.crops.keys());
    run(w, 0.3);
    const left = [...w.field.crops.values()].filter((c) => !before.has(c.id));
    expect(left).toHaveLength(100 * S.dropped);
    expect(left.every((c) => Math.abs(c.y - 800) <= radiusOf(100) && c.x > S.field - reachOf(100) - 40)).toBe(true);
  });
  it("SNAKE-15: starts short, away from others and the edge, and safe for a moment", () => {
    const w = world(["me", "ana", "ben"]);
    const { me, ana } = { me: snake(w, "me"), ana: snake(w, "ana") };
    expect(me.len).toBe(S.startLength);
    expect(Math.hypot(me.body.x - ana.body.x, me.body.y - ana.body.y)).toBeGreaterThan(150);
    ana.body = new Body(me.body.x + 10, me.body.y, 0, 10);
    ana.safe = 0;
    w.advance(STEP, STILL, none);
    expect(me.alive && ana.alive).toBe(true);
    for (let i = 0; i < 30; i++) {
      const alone = new World("me", dice(i + 2));
      alone.start("me");
      run(alone, S.safeSeconds + 0.1);
      expect(snake(alone, "me")).toMatchObject({ alive: true, safe: 0 });
    }
  });
  it("SNAKE-14: starting again is at the start length; villagers do it by themselves", () => {
    const w = world(["me", "lola"], new Map([["lola", "lola"]]));
    run(w, 0.05);
    for (const seat of ["me", "lola"]) put(w, seat, S.field - 15, seat === "me" ? 400 : 1200, 0, 80);
    run(w, 0.2);
    expect(snake(w, "me").alive || snake(w, "lola").alive).toBe(false);
    run(w, S.villagerWait);
    expect(snake(w, "lola").alive).toBe(true);
    expect(snake(w, "lola").len).toBeLessThan(S.startLength + 5);
    expect(snake(w, "me").alive).toBe(false);
    w.start("me");
    expect(snake(w, "me")).toMatchObject({ alive: true, len: S.startLength, life: expect.any(Number) });
    w.start("me"); // on the field already
    expect(w.field.snakes.size).toBe(2);
  });
});

describe("between phones", () => {
  /** A friend's phone, with a host's: every message arrives unless `lose` says so. */
  function pair(lose: (n: number) => boolean = () => false) {
    const w = world(["me", "ana"]);
    const host = new Part("me", w);
    const ana = new Part("ana", null);
    const [toHost, toAna] = [new Map<string, Heard>(), new Map<string, Heard>()];
    let [n, now] = [0, 1];
    const go = (seconds: number, hand: { want: number | null; fast: boolean } = STILL, mine = hand) => {
      for (let i = 0; i < Math.round(seconds * 60); i++) {
        n++;
        now += 1000 / 60;
        host.advance(STEP, mine, toHost);
        ana.advance(STEP, hand, toAna);
        if (n % 4) continue;
        const news = w.news();
        if (news) ana.hear({ news });
        else ana.hear({ beat: true });
        if (lose(n / 4)) continue;
        for (const [seat, at] of Object.entries(ana.here([]))) toHost.set(seat, { at, when: now });
        for (const [seat, at] of Object.entries(host.here([]))) toAna.set(seat, { at, when: now });
      }
    };
    return { w, host, ana, go };
  }
  it("SNAKE-10, SNAKE-12: a friend's field is the host's, body and all, though many messages get lost", () => {
    const { w, ana, go } = pair((n) => n % 3 !== 0);
    ana.hear({ news: w.whole() });
    w.news();
    ana.hear({ news: w.whole() });
    go(2.5, { want: 0.4, fast: false }, { want: 2, fast: false });
    go(0.3);
    expect(ana.field.crops).toEqual(w.field.crops);
    expect(ana.field.lengths).toEqual(w.field.lengths);
    const [there, here] = [snake(w, "ana").body, ana.mine!.body];
    expect(Math.hypot(there.x - here.x, there.y - here.y)).toBeLessThan(30);
    for (let i = 20; i < 90; i += 10) {
      const [a, b] = [there.at(there.along - i), here.at(there.along - i)];
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(4);
    }
  });
  it("a phone that missed something asks for everything, and keeps its own snake where it is", () => {
    const { w, ana } = pair();
    expect(ana.asks(STEP)).toBe(true);
    expect(ana.asks(STEP)).toBe(false);
    ana.hear({ news: w.whole() });
    expect(ana.asks(9)).toBe(false);
    ana.advance(0.5, STILL, none);
    const { body } = ana.mine!;
    w.news();
    run(w, 0.1);
    ana.hear({ news: { ...w.news()!, n: 40 } });
    expect(ana.ready).toBe(false);
    ana.hear({ news: w.whole() });
    expect(ana.mine!.body).toBe(body);
    expect(ana.ready).toBe(true);
  });
  it("SNAKE-17: a friend nobody hears turns into crops, and one who left does at once", () => {
    const w = world(["me", "ana", "ben"]);
    put(w, "me", 400, 400, 0);
    let when = 1;
    const go = (seconds: number, ...talks: string[]) => {
      for (let i = 0; i < seconds * 60; i++) {
        // Round and round, so nobody meets the edge.
        const heard = new Map(talks.map((t) => [t, { at: snake(w, t).body.packed(snake(w, t).life), when: when++ }]));
        w.advance(STEP, { want: snake(w, "me").body.angle + 1, fast: false }, heard);
      }
    };
    go(S.goneSeconds - 0.2, "ben");
    expect(snake(w, "ana").alive).toBe(true);
    go(0.4, "ben");
    expect(snake(w, "ana")).toMatchObject({ alive: false, crash: { how: "gone" } });
    expect(snake(w, "ben").alive).toBe(true);
    w.room(["me", "ana"], NOBODY);
    expect(w.field.snakes.has("ben")).toBe(false);
  });
  it("SNAKE-23: with the host's phone gone everyone stops; back, it finds its friends, counts and goes on as it was", () => {
    const { w, ana, go } = pair();
    ana.hear({ news: w.whole() });
    w.news();
    ana.hear({ news: w.whole() });
    go(0.5);
    for (let i = 0; i < 60 * (S.goneSeconds + 1); i++) ana.advance(STEP, STILL, none);
    expect(ana.stopped).toBe(true);
    const at = { ...ana.mine!.body };
    for (let i = 0; i < 60; i++) ana.advance(STEP, STILL, none);
    expect(ana.mine!.body.x).toBe(at.x);
    // Closed and opened again, from what the phone kept.
    const back = new World("me", dice(), JSON.parse(JSON.stringify(w.whole())) as News);
    back.room(["me", "ana"], NOBODY);
    expect(back.field.lengths).toEqual(w.field.lengths);
    back.back(new Map([["ana", { at: ana.mine!.body.packed(1), when: 5 }]]));
    const x = snake(back, "me").body.x;
    back.advance(1, STILL, new Map([["ana", { at: ana.mine!.body.packed(1), when: 5 }]]));
    expect(back.field.hold).toBe(-1);
    back.advance(STEP, STILL, new Map([["ana", { at: ana.mine!.body.packed(2), when: 6 }]]));
    expect(back.field.hold).toBeGreaterThan(S.countSeconds - 0.1);
    ana.hear({ news: back.whole() });
    expect(ana.field.hold).toBe(back.field.hold);
    back.advance(S.countSeconds - 0.2, STILL, none);
    expect(snake(back, "me").body.x).toBe(x);
    back.advance(0.3, STILL, none);
    back.advance(0.1, STILL, none);
    expect(snake(back, "me").body.x).not.toBe(x);
  });
  it("friends who don't come back aren't waited for forever", () => {
    const w = world(["me", "ana"]);
    w.back(none);
    w.advance(balance.rooms.connectSeconds - 1, STILL, none);
    expect(w.field.hold).toBe(-1);
    w.advance(1.1, STILL, none);
    expect(w.field.hold).toBeGreaterThan(0);
  });
  it("where a snake is, is only taken when it can be, and never backward", () => {
    const b = new Body(800, 800, 0, 10);
    const old = b.packed(1);
    expect(isAt(old)).toBe(true);
    for (const no of ["x", [1, 2, 3], old.slice(0, 7), old.map(() => "1"), [...old, ...old], old.map(() => Infinity)]) expect(isAt(no)).toBe(false);
    b.step(null, false);
    expect(b.take(old as At)).toBeNull();
    expect(b.take([1, 0, b.last + 9999, 0, 0, 0, 1, 1] as At)).toBeNull();
    expect(Body.from(b.packed(1, Infinity)).dots).toHaveLength(b.dots.length);
    expect(b.at(-5)).toEqual(b.dots[0]);
    expect(b.at(b.along + 50)).toMatchObject({ x: b.x, y: b.y });
    for (let i = 0; i < 600; i++) b.step(null, false);
    b.trim(10);
    expect(b.dots.length * DOT).toBeLessThan(reachOf(10) + 200);
  });
});

describe("SNAKE-18: villagers", () => {
  it("eat, grow, mostly keep off the hedge, and the better one is, the longer", () => {
    const who: VillagerId[] = ["lola", "gill", "rocky", "marnie", "daisy", "taylor", "paige", "petunia"];
    const [sum, crashes] = [{ best: 0, easy: 0 }, { edge: 0, snake: 0, gone: 0 }];
    for (let game = 1; game <= 4; game++) {
      const w = new World("nobody", dice(game * 7));
      w.room(who, new Map(who.map((v) => [v, v])));
      for (let i = 0; i < 180 * 60; i++) {
        w.advance(STEP, STILL, none);
        if (i % 60) continue;
        for (const [, how] of w.news()?.crashed ?? []) crashes[how]++;
        for (const s of w.field.alive) {
          if (s.seat === "lola") sum.best += s.len;
          if (["daisy", "taylor", "paige", "petunia"].includes(s.seat)) sum.easy += s.len / 4;
        }
      }
      expect(Math.max(...Object.values(w.field.lengths))).toBeGreaterThan(40);
    }
    expect(sum.best).toBeGreaterThan(sum.easy);
    expect(crashes.snake).toBeGreaterThan(crashes.edge);
  }, 60_000);
});

describe("the game in a room, and what's seen", () => {
  it("SNAKE-1, SNAKE-3: 2 to 8, each with their own snake", () => {
    expect(GARDEN_SNAKES.players).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(GARDEN_SNAKES.picks.options).toHaveLength(8);
    expect(GARDEN_SNAKES.together.dropIn).toBe(true);
  });
  it("SNAKE-2: only the host ends it", () => {
    const play = GARDEN_SNAKES.start(["h", "a"], {}, Math.random);
    const { report, over, tick } = GARDEN_SNAKES.together;
    expect(over(play)).toBe(false);
    expect(tick(play, 0, none, NOBODY)).toBe(play);
    expect(report(play, "a", { end: {} }, 0)).toBeNull();
    expect(report(play, "h", null, 0)).toBeNull();
    const end = report(play, "h", { end: { h: 12 } }, 0)!;
    expect(over(end)).toBe(true);
    expect(end.lengths).toEqual({ h: 12 });
    expect(GARDEN_SNAKES.leave(play, "a")).toBe(play);
  });
  it("SNAKE-4: longest first", () => {
    const w = world(["me", "ana", "ben"]);
    put(w, "ana", 800, 800, 0, 50);
    put(w, "ben", 400, 800, 0, 20);
    expect(w.field.order.map((s) => s.seat)).toEqual(["ana", "ben", "me"]);
  });
  it("SNAKE-19: the shorter side always shows as much, and the picture stops at the hedge", () => {
    expect(seen(440, 956).w).toBeCloseTo(S.view);
    expect(seen(956, 440).h).toBeCloseTo(S.view);
    expect(seen(956, 440).w).toBeCloseTo((S.view * 956) / 440);
    expect(cornerOf({ x: 800, y: 800 }, 400, 800)).toEqual({ x: 600, y: 400 });
    const near = cornerOf({ x: 5, y: S.field - 5 }, 400, 800);
    expect(near.x).toBeLessThan(0);
    expect(near.x).toBeGreaterThan(-100);
    expect(near.y + 800).toBeLessThan(S.field + 100);
    expect(cornerOf({ x: 5, y: 5 }, 4000, 400).x).toBe((S.field - 4000) / 2);
  });
  it("opens its mouth for a crop ahead, not behind", () => {
    const w = world(["me"]);
    const s = put(w, "me", 800, 800, 0);
    w.field.crops.clear();
    w.field.crops.set(1, { id: 1, x: 830, y: 800, kind: 0 });
    expect(hungry(w.field, s, () => false)).toBe(true);
    expect(hungry(w.field, s, () => true)).toBe(false);
    s.body.angle = Math.PI;
    expect(hungry(w.field, s, () => false)).toBe(false);
  });
});
