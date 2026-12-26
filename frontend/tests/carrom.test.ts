import { balance } from "@shared/balance";
import { describe, expect, it } from "vitest";
import { CARROM, type CarromMove, type CarromPlay, shotOf, villagerShot, winnersOf } from "../src/carrom/game";
import { FRAME, MIDDLE, POCKETS, RACK, STRIKER, freeAlong, kindOf, putBack, shoot, slideOut, step, strikerAt, turned } from "../src/carrom/physics";
import { offersOf } from "../src/rooms/room";

// Covers docs/design/carrom.md: the rules and how pieces slide.

const C = balance.carrom;
const two = (first = 0) => CARROM.start(["Ana", "Ben"], { Ana: "orange-peach", Ben: "teal-leaf" }, () => first);
const four = () => CARROM.start(["Ana", "Ben", "Cat", "Dan"], { Ana: "orange-peach", Ben: "orange-sun", Cat: "teal-leaf", Dan: "teal-star" }, () => 0);
/** A shot that sank these, and moved nothing else. */
const sank = (play: CarromPlay, ...sunk: number[]): CarromMove => ({ along: 0, angle: 0, power: 1, seconds: 1, sunk, pieces: play.pieces.filter((p) => !sunk.includes(p.id)) });
const shot = (play: CarromPlay, ...sunk: number[]) => CARROM.move(play, CARROM.turn(play)!, sank(play, ...sunk))!;
let seed = 11;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

describe("CARROM-1 to CARROM-3: who plays, and where", () => {
  it("CARROM-2: 2 or 4, with one striker of each color for two", () => {
    expect(CARROM.players).toEqual([2, 4]);
    expect(offersOf(CARROM, 2).map((o) => o.id)).toEqual(["orange-peach", "teal-leaf"]);
    expect(offersOf(CARROM, 4)).toHaveLength(4);
  });
  it("two sit across from each other", () => expect(two().sides).toEqual({ Ana: 0, Ben: 2 }));
  it("CARROM-2: partners have the same color, sit across, and turns go around", () => {
    const p = four();
    expect(p.teams).toEqual({ Ana: 0, Ben: 0, Cat: 1, Dan: 1 });
    expect(p.turns).toEqual(["Ana", "Cat", "Ben", "Dan"]);
    expect(Math.abs(p.sides.Ana! - p.sides.Ben!)).toBe(2);
  });
  it("who starts is random", () => expect([CARROM.turn(two(0)), CARROM.turn(two(0.9))]).toEqual(["Ana", "Ben"]));
});

describe("CARROM-4: the pieces", () => {
  it("are 9 white, 9 black and the queen in the middle, none on another", () => {
    const kinds = RACK.map((p) => kindOf(p.id));
    expect([kinds.filter((k) => k === "white").length, kinds.filter((k) => k === "black").length, kinds[0]]).toEqual([9, 9, "queen"]);
    expect(RACK[0]).toMatchObject({ x: MIDDLE, y: MIDDLE });
    for (const a of RACK) for (const b of RACK) if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(2 * C.pieceRadius);
  });
  it("anyone scores for any of them", () => {
    expect(shot(two(), 0).scores).toEqual([50, 0]);
    expect(shot(two(), 1, 10).scores).toEqual([30, 0]);
    expect(shot(two(0.9), 1).scores).toEqual([0, 20]);
  });
});

describe("CARROM-5: winning", () => {
  it("the first side to the goal, partners together", () => {
    const p = shot({ ...four(), scores: [140, 0] }, 1);
    expect([p.scores[0], CARROM.turn(p), winnersOf(p)]).toEqual([160, null, [0]]);
    expect([C.goal, C.points]).toEqual([160, { queen: 50, white: 20, black: 10 }]);
  });
  it("on an empty board the higher score wins, and a tie is shared", () => {
    const last = { ...two(), pieces: [RACK[18]!], scores: [100, 120] as const };
    const p = shot(last, RACK[18]!.id);
    expect([CARROM.turn(p), winnersOf(p)]).toEqual([null, [1]]);
    expect(winnersOf({ ...p, scores: [120, 120] })).toEqual([0, 1]);
  });
});

describe("CARROM-6: the striker's place", () => {
  it("is on its own side's line, and never on a piece", () => {
    expect([0, 1, 2, 3].map((s) => strikerAt(s, 0)).map((p) => [Math.round(p.x), Math.round(p.y)])).toEqual([[200, 311], [90, 200], [200, 90], [311, 200]]);
    const at = strikerAt(0, 0.5);
    const free = freeAlong([{ id: 1, ...at }], 0, 0.5);
    expect(free).not.toBe(0.5);
    const s = strikerAt(0, free);
    expect(Math.hypot(s.x - at.x, s.y - at.y)).toBeGreaterThanOrEqual(C.pieceRadius + C.strikerRadius);
    expect(freeAlong([], 0, 7)).toBe(1);
  });
  it("turning a spot to a side and back changes nothing", () => {
    for (const s of [0, 1, 2, 3]) expect(turned(turned({ x: 50, y: 120 }, s), (4 - s) % 4)).toEqual({ x: 50, y: 120 });
  });
});

describe("CARROM-7 to CARROM-9: whose turn is next", () => {
  it("sinking a piece is another shot, sinking nothing isn't", () => {
    expect(CARROM.turn(shot(two(), 3))).toBe("Ana");
    expect(CARROM.turn(shot(two()))).toBe("Ben");
  });
  it("sinking the striker loses the turn and 10 points, and what was sunk comes back to the middle", () => {
    const p = shot({ ...two(), scores: [30, 0], pieces: RACK.slice(0, 5) }, STRIKER, 0, 1);
    expect([CARROM.turn(p), p.scores]).toEqual(["Ben", [20, 0]]);
    expect(p.pieces.map((x) => x.id).sort()).toEqual([0, 1, 10, 2, 11].sort());
    expect(shot(two(), STRIKER).scores).toEqual([0, 0]); // never below 0
    const back = putBack(RACK.slice(3), [0, 1, 10]);
    for (const a of back) for (const b of back) if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(2 * C.pieceRadius - 0.01);
  });
  it("running out of time only passes the turn", () => {
    expect(CARROM.turnSeconds).toBe(C.turnSeconds);
    const p = CARROM.pass({ ...two(), scores: [30, 0] }, "Ana");
    expect([CARROM.turn(p), p.scores]).toEqual(["Ben", [30, 0]]);
    expect(CARROM.pass(p, "Ana")).toBe(p);
  });
});

describe("CARROM-10: leaving", () => {
  it("a partner takes over their turns", () => {
    const p = CARROM.leave(four(), "Ben");
    expect(p.turns).toEqual(["Ana", "Cat", "Ana", "Dan"]);
    expect(winnersOf(CARROM.leave(p, "Ana"))).toEqual([1]);
    expect(CARROM.leave(p, "Eve")).toBe(p);
  });
  it("with nobody left on a side, the other wins, whatever the score", () => {
    const p = CARROM.leave({ ...two(), scores: [0, 100] }, "Ben");
    expect([CARROM.turn(p), winnersOf(p)]).toEqual([null, [0]]);
  });
});

describe("CARROM-12: a shot", () => {
  it("is the same every time, keeps every piece on the board, and loses none", () => {
    for (let i = 0; i < 12; i++) {
      const [angle, power] = [-Math.PI / 2 + (random() - 0.5), 0.4 + random() * 0.6];
      const a = slideOut(RACK, strikerAt(0, 0), angle, power);
      expect(slideOut(RACK, strikerAt(0, 0), angle, power)).toEqual(a);
      expect(a.pieces.length + a.sunk.filter((id) => id !== STRIKER).length).toBe(19);
      for (const p of a.pieces) expect(Math.max(Math.abs(p.x - MIDDLE), Math.abs(p.y - MIDDLE))).toBeLessThanOrEqual(FRAME - C.pieceRadius + 1);
      expect(a.seconds).toBeLessThanOrEqual(C.rollSeconds);
    }
  });
  it("something over a pocket falls in, the striker too", () => {
    const pocket = POCKETS[3]!;
    const near = { id: 4, x: pocket.x - 60, y: pocket.y };
    expect(slideOut([near], { x: pocket.x - 110, y: pocket.y }, 0, 0.35).sunk).toContain(4);
    const slide = shoot([], { x: pocket.x - 40, y: pocket.y }, 0, 0.5);
    while (slide.moving) step(slide);
    expect(slide.sunk).toEqual([STRIKER]);
  });
  it("the ending sent is taken, unless pieces are missing or made up", () => {
    const p = two();
    expect(CARROM.move(p, "Ben", sank(p))).toBeNull();
    const good = sank(p, 2);
    for (const bad of [null, {}, { ...good, sunk: [] }, { ...good, sunk: [2, 2] }, { ...good, angle: NaN }, { ...good, pieces: [null] }, { ...good, sunk: [2, 40] }]) expect(CARROM.move(p, "Ana", bad)).toBeNull();
    expect(CARROM.seconds(p, good, p)).toBeCloseTo(1.6);
    expect(CARROM.seconds(p, null, p)).toBe(0);
  });
});

describe("CARROM-13: villagers", () => {
  it("shoot from their own side, not quite as they meant, and finish whole games", () => {
    let play = four();
    let shots = 0;
    while (CARROM.turn(play) && shots++ < 600) {
      const who = CARROM.turn(play)!;
      const { move, shows } = CARROM.villager(play, who, "lola", random);
      expect(shows).toHaveLength(4);
      const next = CARROM.move(play, who, move);
      expect(next).not.toBeNull();
      play = next!;
      expect(play.pieces.length).toBeLessThanOrEqual(19);
    }
    expect(CARROM.turn(play)).toBeNull();
    expect(CARROM.skip(play, new Map(), random)).toBe(play);
  });
  it("miss by up to their aim", () => {
    const { meant, aim } = villagerShot(two(), "Ana", random);
    expect(Math.abs(meant.angle! - aim.angle!)).toBeLessThanOrEqual((C.villager.aim * Math.PI) / 180);
    expect(shotOf(two(), "Ana", 0, -Math.PI / 2, 0.5).pieces.length).toBeGreaterThan(15);
  });
});
