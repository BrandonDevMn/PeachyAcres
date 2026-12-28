import { balance } from "@shared/balance";
import { describe, expect, it } from "vitest";
import { CARROM, type CarromMove, type CarromPlay, colorOf, leftOf, shotOf, villagerShot, winnerOf } from "../src/carrom/game";
import { FRAME, MIDDLE, POCKETS, QUEEN, RACK, STRIKER, freeAlong, kindOf, putBack, shoot, slideOut, step, strikerAt, turned } from "../src/carrom/physics";
import { offersOf } from "../src/rooms/room";

// Covers docs/design/carrom.md: the rules and how pieces slide.

const C = balance.carrom;
const two = (first = 0) => CARROM.start(["Ana", "Ben"], { Ana: "orange-peach", Ben: "teal-leaf" }, () => first);
const four = () => CARROM.start(["Ana", "Ben", "Cat", "Dan"], { Ana: "orange-peach", Ben: "orange-sun", Cat: "teal-leaf", Dan: "teal-star" }, () => 0);
/** A shot that sank these, and moved nothing else. */
const sank = (play: CarromPlay, ...sunk: number[]): CarromMove => ({ along: 0, angle: 0, power: 1, seconds: 1, sunk, pieces: play.pieces.filter((p) => !sunk.includes(p.id)) });
const [WHITE, BLACK] = [[1, 2, 3, 4, 5, 6, 7, 8, 9], [10, 11, 12, 13, 14, 15, 16, 17, 18]];
/** A game with only these on the board. */
const left = (play: CarromPlay, ...ids: number[]): CarromPlay => ({ ...play, pieces: RACK.filter((p) => ids.includes(p.id)) });
const ids = (play: CarromPlay) => play.pieces.map((p) => p.id).sort((a, b) => a - b);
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
    // CARROM-3: sides are numbered clockwise, so counterclockwise is the bottom, right, top, left.
    expect(p.turns.map((t) => p.sides[t])).toEqual([0, 3, 2, 1]);
  });
  it("CARROM-3, CARROM-16: who breaks is random, and has white", () => {
    expect([CARROM.turn(two(0)), CARROM.turn(two(0.9))]).toEqual(["Ana", "Ben"]);
    expect([colorOf(two(0), 0), colorOf(two(0), 1), colorOf(two(0.9), 0), colorOf(two(0.9), 1)]).toEqual(["white", "black", "black", "white"]);
  });
});

describe("CARROM-4: the pieces", () => {
  it("are 9 white, 9 black and the queen in the middle, none on another", () => {
    const kinds = RACK.map((p) => kindOf(p.id));
    expect([kinds.filter((k) => k === "white").length, kinds.filter((k) => k === "black").length, kinds[0]]).toEqual([9, 9, "queen"]);
    expect(RACK[0]).toMatchObject({ x: MIDDLE, y: MIDDLE });
    for (const a of RACK) for (const b of RACK) if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(2 * C.pieceRadius);
  });
  it("each side has 9", () => expect([C.pieces, leftOf(two(), 0), leftOf(two(), 1)]).toEqual([9, 9, 9]));
});

describe("CARROM-17, CARROM-18: the queen", () => {
  it("sunk with one of yours is covered at once", () => {
    const p = shot(two(), QUEEN, 1);
    expect([p.covered, p.cover, CARROM.turn(p), ids(p).includes(QUEEN)]).toEqual([0, null, "Ana", false]);
  });
  it("sunk alone, with one of yours in already, has to be covered by the next shot", () => {
    const p = shot(left(two(), QUEEN, 2, 3, ...BLACK), QUEEN);
    expect([p.cover, p.covered, CARROM.turn(p)]).toEqual(["Ana", null, "Ana"]);
    const covered = shot(p, 2);
    expect([covered.covered, covered.cover, CARROM.turn(covered)]).toEqual([0, null, "Ana"]);
    for (const missed of [shot(p), shot(p, 10), shot(p, STRIKER, 2), CARROM.pass(p, "Ana")]) expect([missed.covered, missed.cover, CARROM.turn(missed), ids(missed).includes(QUEEN)]).toEqual([null, null, "Ben", true]);
  });
  it("sunk with none of yours in comes back", () => {
    const p = shot(two(), QUEEN);
    expect([p.cover, CARROM.turn(p), ids(p).includes(QUEEN)]).toEqual([null, "Ben", true]);
  });
  it("comes back on a foul, and when whoever has to cover her leaves", () => {
    const foul = shot(left(two(), QUEEN, 2, 3, ...BLACK), QUEEN, STRIKER);
    expect([foul.cover, ids(foul).includes(QUEEN)]).toEqual([null, true]);
    const p = shot(left(four(), QUEEN, 2, 3, ...BLACK), QUEEN);
    const gone = CARROM.leave(p, "Ana");
    expect([gone.cover, ids(gone).includes(QUEEN), CARROM.turn(gone)]).toEqual([null, true, "Cat"]);
  });
});

describe("CARROM-5, CARROM-19, CARROM-20: winning", () => {
  const covered = (play: CarromPlay, by: 0 | 1): CarromPlay => ({ ...play, covered: by });
  it("the first side with all its pieces in, once the queen is covered, whoever covered her", () => {
    for (const by of [0, 1] as const) {
      const p = shot(covered(left(two(), 1, 10), by), 1);
      expect([CARROM.turn(p), winnerOf(p), p.won?.why]).toEqual([null, 0, "cleared"]);
    }
    expect(winnerOf(two())).toBeNull();
  });
  it("CARROM-19: your last piece before the queen is covered loses; the one that covers her wins", () => {
    const early = shot(left(two(), QUEEN, 1, 10), 1);
    expect([CARROM.turn(early), winnerOf(early), early.won?.why]).toEqual([null, 1, "early"]);
    expect(winnerOf(shot(left(two(), QUEEN, 1, 10), QUEEN, 1))).toBe(0);
    expect(winnerOf(shot(shot(left(two(), QUEEN, 1, 10), QUEEN), 1))).toBe(0);
  });
  it("CARROM-20: sinking the others' last piece makes them win, queen covered or not; both last ones are yours", () => {
    for (const play of [left(two(), QUEEN, 1, 10), covered(left(two(), 1, 10), 0)]) {
      const p = shot(play, 10);
      expect([CARROM.turn(p), winnerOf(p), p.won?.why]).toEqual([null, 1, "given"]);
    }
    expect(winnerOf(shot(covered(left(two(), 1, 10), 1), 1, 10))).toBe(0);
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
  it("sinking one of your own is another shot; nothing, or only theirs, isn't", () => {
    expect(CARROM.turn(shot(two(), 3))).toBe("Ana");
    expect(CARROM.turn(shot(two(), 3, 10))).toBe("Ana");
    expect(CARROM.turn(shot(two()))).toBe("Ben");
    const theirs = shot(two(), 10);
    expect([CARROM.turn(theirs), leftOf(theirs, 1)]).toEqual(["Ben", 8]);
  });
  it("CARROM-8: a foul gives back what was sunk and one from before; theirs stay in", () => {
    const p = shot(left(two(), QUEEN, ...WHITE.slice(2), ...BLACK), STRIKER, 3, 10);
    expect([CARROM.turn(p), leftOf(p, 0), leftOf(p, 1), p.owes]).toEqual(["Ben", 8, 8, [0, 0]]);
    const back = putBack(RACK.slice(3), [0, 1, 10]);
    for (const a of back) for (const b of back) if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(2 * C.pieceRadius - 0.01);
  });
  it("CARROM-8: with none in, the side owes one, and the next it sinks comes back", () => {
    const p = shot(two(), STRIKER);
    expect([p.owes, leftOf(p, 0)]).toEqual([[C.penalty, 0], 9]);
    const paid = shot({ ...p, at: 0 }, 1);
    expect([paid.owes, leftOf(paid, 0), CARROM.turn(paid)]).toEqual([[0, 0], 9, "Ana"]);
  });
  it("running out of time only passes the turn", () => {
    expect(CARROM.turnSeconds).toBe(C.turnSeconds);
    const p = CARROM.pass(left(two(), QUEEN, 1, 10), "Ana");
    expect([CARROM.turn(p), ids(p)]).toEqual(["Ben", [QUEEN, 1, 10]]);
    expect(CARROM.pass(p, "Ana")).toBe(p);
  });
});

describe("CARROM-10: leaving", () => {
  it("a partner takes over their turns", () => {
    const p = CARROM.leave(four(), "Ben");
    expect(p.turns).toEqual(["Ana", "Cat", "Ana", "Dan"]);
    expect(winnerOf(CARROM.leave(p, "Ana"))).toBe(1);
    expect(CARROM.leave(p, "Eve")).toBe(p);
  });
  it("with nobody left on a side, the other wins, whatever is in", () => {
    const p = CARROM.leave(left(two(), ...WHITE, 10), "Ben");
    expect([CARROM.turn(p), winnerOf(p)]).toEqual([null, 0]);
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
    while (CARROM.turn(play) && shots++ < 3000) {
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
  it("go for their own color, and for the queen before their last piece", () => {
    // Each piece sits in front of its own pocket.
    const at = (id: number, k: number) => ({ id, x: MIDDLE + (POCKETS[k]!.x - MIDDLE) * 0.8, y: MIDDLE + (POCKETS[k]!.y - MIDDLE) * 0.8 });
    const count = (play: CarromPlay) => {
      const sunk: number[] = [];
      for (let i = 0; i < 300; i++) {
        const { along, angle, power } = villagerShot(play, "Ana", random).meant;
        sunk.push(...shotOf(play, "Ana", along, angle!, power).sunk);
      }
      return (id: number) => sunk.filter((x) => x === id).length;
    };
    const own = count({ ...two(), pieces: [at(1, 0), at(2, 2), at(10, 1), at(11, 3)] });
    expect(own(1) + own(2)).toBeGreaterThan(3 * (own(10) + own(11)));
    const last = count({ ...two(), pieces: [at(1, 0), at(QUEEN, 1), at(10, 2)] });
    expect(last(QUEEN)).toBeGreaterThan(last(1));
  });
  it("miss by up to their aim", () => {
    const { meant, aim } = villagerShot(two(), "Ana", random);
    expect(Math.abs(meant.angle! - aim.angle!)).toBeLessThanOrEqual((C.villager.aim * Math.PI) / 180);
    expect(shotOf(two(), "Ana", 0, -Math.PI / 2, 0.5).pieces.length).toBeGreaterThan(15);
  });
});
