import { balance } from "@shared/balance";
import { describe, expect, it } from "vitest";
import { type Domino, MEXICAN, TRAIN, type TrainMove, type TrainPlay, canPlay, dealtTo, dotsOf, endOf, fitsOn, isDouble, placesOf, trainsFor, villagerMove, wholeSet } from "../src/train/game";

// Covers docs/design/mexican-train.md: the rules.

const from = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const seatsOf = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`);
const begin = (n: number, seed = 7) => TRAIN.start(seatsOf(n), {}, from(seed));
/** A table to try one thing on: a's turn, the double-6 in the middle. */
const table = (more: Partial<TrainPlay> = {}): TrainPlay => {
  const hands = more.hands ?? { a: [[6, 9], [1, 2]], b: [[3, 6], [1, 1]], c: [[0, 4], [5, 5]] };
  const boneyard = more.boneyard ?? [[7, 8], [10, 11]];
  return {
    seats: ["a", "b", "c"], left: [], center: 6, trains: { a: [], b: [], c: [], [MEXICAN]: [] }, open: [], shuffle: false, turn: "a", cover: null, last: null, winner: null,
    ...more, hands, boneyard, boneyardCount: boneyard.length, counts: Object.fromEntries(Object.entries(hands).map(([s, h]) => [s, h!.length])),
  };
};
const play = (domino: Domino, train: string): TrainMove => ({ do: "play", domino, train });
const draw: TrainMove = { do: "draw" };
const move = (t: TrainPlay, m: unknown) => TRAIN.move(t, t.turn!, m);

describe("the start", () => {
  it("TRAIN-1, TRAIN-2: 2 to 8 play with a double-12 set; a double in the middle, and 15, 12 or 10 each", () => {
    expect(TRAIN.players).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(wholeSet()).toHaveLength(91);
    expect(TRAIN.players.map(dealtTo)).toEqual([15, 15, 15, 12, 12, 10, 10]);
    for (const n of TRAIN.players) {
      const p = begin(n);
      const all = [[p.center, p.center], ...Object.values(p.hands).flatMap((h) => h!), ...p.boneyard];
      expect(all).toHaveLength(91);
      expect(new Set(all.map(String)).size).toBe(91);
      expect(Object.values(p.counts)).toEqual(Array(n).fill(dealtTo(n)));
      expect(p.boneyardCount).toBe(90 - n * dealtTo(n));
    }
  });
  it("TRAIN-2, TRAIN-4: any double can be in the middle and anyone can go first, then it's clockwise", () => {
    const many = Array.from({ length: 400 }, (_, i) => begin(4, i * 7919 + 1));
    expect(new Set(many.map((p) => p.center)).size).toBe(13);
    expect(new Set(many.map((p) => p.turn)).size).toBe(4);
    const t = table({ turn: "c", hands: { a: [[1, 2]], b: [[1, 3]], c: [[4, 6], [2, 2]] } });
    expect(move(t, play([4, 6], "c"))!.turn).toBe("a");
  });
  it("TRAIN-3: everyone picks one of eight fruits", () => {
    expect(TRAIN.picks.options.map((o) => o.name).sort()).toEqual(["Blackberry", "Blueberry", "Cherry", "Coconut", "Lemon", "Peach", "Plum", "Watermelon"]);
  });
});

describe("trains", () => {
  it("TRAIN-5: a train starts from the middle's number, and each domino matches the end before it, whichever way round", () => {
    const one = move(table(), play([6, 9], "a"))!;
    expect(one.trains.a).toEqual([[6, 9]]);
    expect(endOf(one, "a")).toBe(9);
    const two = move({ ...one, turn: "a", hands: { ...one.hands, a: [[4, 9], [1, 2]] } }, play([4, 9], "a"))!;
    expect(two.trains.a).toEqual([[6, 9], [9, 4]]);
    expect(move(table(), play([1, 2], "a"))).toBeNull();
  });
  it("TRAIN-5: anyone can start the Mexican Train on their first turn", () => {
    expect(move(table(), play([6, 9], MEXICAN))!.trains[MEXICAN]).toEqual([[6, 9]]);
  });
  it("TRAIN-6: your own, the Mexican Train and open ones, never a closed one", () => {
    expect(trainsFor(table(), "a")).toEqual(["a", MEXICAN]);
    expect(move(table(), play([6, 9], "b"))).toBeNull();
    const t = table({ open: ["b"] });
    expect(trainsFor(t, "a")).toEqual(["a", MEXICAN, "b"]);
    expect(move(t, play([6, 9], "b"))!.trains.b).toEqual([[6, 9]]);
  });
});

describe("a turn", () => {
  it("TRAIN-7: is one domino, and you can't draw when one fits", () => {
    const t = table();
    expect(move(t, draw)).toBeNull();
    expect(move(t, play([6, 9], "a"))).toMatchObject({ turn: "b", counts: { a: 1 }, last: { seat: "a", did: "played", train: "a" } });
  });
  it("TRAIN-8: with none that fits you draw one, and play it where you like if it fits", () => {
    const t = table({ hands: { a: [[1, 2]], b: [[3, 6]], c: [[0, 4]] }, boneyard: [[6, 8], [7, 7]] });
    const drew = move(t, draw)!;
    expect(drew).toMatchObject({ turn: "a", open: [], counts: { a: 2 }, boneyardCount: 1 });
    expect(fitsOn(drew, "a", [6, 8])).toEqual(["a", MEXICAN]);
    expect(move(drew, draw)).toBeNull();
    expect(move(drew, play([6, 8], MEXICAN))).toMatchObject({ turn: "b", open: [] });
  });
  it("TRAIN-8: if it doesn't fit, or there's none to draw, your train opens and the turn ends", () => {
    const hands = { a: [[1, 2]], b: [[3, 6]], c: [[0, 4]] } as const;
    expect(move(table({ hands }), draw)).toMatchObject({ turn: "b", open: ["a"], counts: { a: 2 }, last: { did: "drew" } });
    expect(move(table({ hands, boneyard: [] }), draw)).toMatchObject({ turn: "b", open: ["a"], counts: { a: 1 }, last: { did: "passed" } });
  });
  it("TRAIN-9: playing on your own train closes it; playing elsewhere doesn't", () => {
    const t = table({ open: ["a", "b"] });
    expect(move(t, play([6, 9], "a"))!.open).toEqual(["b"]);
    expect(move(t, play([6, 9], MEXICAN))!.open).toEqual(["a", "b"]);
  });
  it("TRAIN-10: when time runs out your train opens and nothing is drawn", () => {
    expect(TRAIN.turnSeconds).toBe(balance.train.turnSeconds);
    expect(TRAIN.pass(table(), "a")).toMatchObject({ turn: "b", open: ["a"], counts: { a: 2 }, boneyardCount: 2 });
    const t = table({ cover: "c", trains: { a: [], b: [], c: [[6, 6]], [MEXICAN]: [] } });
    expect(TRAIN.pass(t, "a").cover).toBe("c");
  });
  it("takes nothing that isn't a move", () => {
    for (const m of [null, 3, {}, { do: "play" }, { do: "play", domino: [6], train: "a" }, play([6, 10], "a"), play([6, 9], "nobody")]) expect(move(table(), m)).toBeNull();
    expect(TRAIN.move(table(), "b", play([3, 6], "b"))).toBeNull();
  });
});

describe("doubles", () => {
  const t = table({ center: 9, hands: { a: [[4, 9], [4, 4], [1, 2]], b: [[4, 7], [0, 9]], c: [[0, 1], [9, 11]] }, trains: { a: [[9, 4]], b: [], c: [], [MEXICAN]: [] } });
  const laid = move(t, play([4, 4], "a"))!;
  it("TRAIN-11: you play again, and only to cover it", () => {
    expect(laid).toMatchObject({ turn: "a", cover: "a" });
    expect(trainsFor(laid, "a")).toEqual(["a"]);
    expect(move(laid, play([4, 9], MEXICAN))).toBeNull();
    expect(move(laid, play([4, 9], "a"))).toMatchObject({ turn: "b", cover: null });
  });
  it("TRAIN-11: with nothing to cover it you draw one, and if that doesn't your train opens", () => {
    const none = { ...laid, hands: { ...laid.hands, a: [[1, 2]] as const } };
    expect(move(none, draw)).toMatchObject({ turn: "b", cover: "a", open: ["a"] });
    expect(move({ ...none, boneyard: [[4, 12]] }, draw)).toMatchObject({ turn: "a", cover: "a", open: [] });
  });
  it("TRAIN-12: until then everyone has to cover it, on a closed train too, and can play nowhere else", () => {
    const on = table({ ...laid, cover: MEXICAN, trains: { ...laid.trains, [MEXICAN]: [[9, 4], [4, 4]] }, turn: "b" });
    expect(move(on, play([0, 9], "b"))).toBeNull();
    expect(move(on, play([4, 7], MEXICAN))).toMatchObject({ turn: "c", cover: null });
    const closed = { ...laid, turn: "b", open: [] };
    expect(trainsFor(closed, "b")).toEqual(["a"]);
    expect(move(closed, play([4, 7], "a"))!.trains.a!.at(-1)).toEqual([4, 7]);
  });
  it("TRAIN-13: one nobody can ever cover counts as covered", () => {
    const fours = wholeSet().filter((d) => d.includes(4) && !isDouble(d));
    const out = { ...t, trains: { ...t.trains, b: fours.filter((d) => !d.includes(9)), a: [[9, 4]] as const }, hands: { ...t.hands, a: [[4, 4], [1, 2]] as const } };
    expect(move(out, play([4, 4], "a"))).toMatchObject({ turn: "b", cover: null });
  });
});

describe("the end", () => {
  it("TRAIN-14: whoever plays their last domino wins at once, on a double too", () => {
    expect(move(table({ hands: { a: [[6, 9]], b: [[1, 1]], c: [[0, 0]] } }), play([6, 9], "a"))).toMatchObject({ turn: null, winner: "a" });
    const t = table({ center: 3, hands: { a: [[5, 5]], b: [[1, 1]], c: [[0, 1]] }, trains: { a: [[3, 5]], b: [], c: [], [MEXICAN]: [] } });
    expect(move(t, play([5, 5], "a"))).toMatchObject({ turn: null, winner: "a", cover: null });
  });
  it("TRAIN-15: with the boneyard empty and nobody able to play it ends, and the fewest dots win; equal dots share", () => {
    const t = table({ boneyard: [], hands: { a: [[1, 2]], b: [[0, 3]], c: [[5, 5]] } });
    const over = move(t, draw)!;
    expect(over).toMatchObject({ turn: null, winner: null });
    expect(placesOf(over)).toEqual([{ seat: "a", place: 1, dots: 3 }, { seat: "b", place: 1, dots: 3 }, { seat: "c", place: 3, dots: 10 }]);
  });
  it("TRAIN-15: goes on while a domino fits a train that's still closed, because that train will open", () => {
    const t = table({ boneyard: [], hands: { a: [[1, 2]], b: [[0, 3]], c: [[5, 8]] }, trains: { a: [], b: [[6, 8]], c: [], [MEXICAN]: [] } });
    expect(move(t, draw)!.turn).toBe("b");
  });
  it("TRAIN-16: the rest go by their dots, and a double-blank never ties with whoever went out", () => {
    const over = move(table({ hands: { a: [[6, 9]], b: [[8, 12]], c: [[0, 0]] } }), play([6, 9], "a"))!;
    expect(placesOf(over)).toEqual([{ seat: "a", place: 1, dots: 0 }, { seat: "c", place: 2, dots: 0 }, { seat: "b", place: 3, dots: 20 }]);
    expect([dotsOf([[8, 12]]), dotsOf([[4, 6]]), dotsOf([[0, 3]])]).toEqual([20, 10, 3]);
  });
  it("TRAIN-17: a leaver's dominoes are shuffled into the boneyard and their train is everyone's", () => {
    const gone = TRAIN.leave(table(), "a");
    expect(gone).toMatchObject({ turn: "b", open: ["a"], boneyardCount: 4, winner: null });
    expect(trainsFor(gone, "b")).toContain("a");
    const dealt = TRAIN.deal!(gone, () => 0);
    expect(dealt.boneyard).not.toEqual(gone.boneyard);
    expect([...dealt.boneyard].sort()).toEqual([...gone.boneyard].sort());
    expect(TRAIN.deal!(dealt, () => 0)).toBe(dealt);
    expect(TRAIN.leave(table({ turn: "c" }), "a").turn).toBe("c");
    expect(TRAIN.pass({ ...gone, turn: "c" }, "c").turn).toBe("b");
    expect(TRAIN.leave(gone, "b")).toMatchObject({ turn: null, winner: "c" });
    expect(placesOf(TRAIN.leave(gone, "b")).map((p) => p.seat)).toEqual(["c"]);
  });
});

describe("TRAIN-18: what's hidden", () => {
  it("others' dominoes, the boneyard and what somebody drew; watchers see nobody's; at the end all are shown", () => {
    const drew = move(table({ hands: { a: [[1, 2]], b: [[3, 6]], c: [[0, 4]] } }), draw)!;
    expect(TRAIN.seenBy!(drew, "a")).toMatchObject({ hands: { a: [[1, 2], [7, 8]], b: null, c: null }, boneyard: [], boneyardCount: 1, last: { domino: [7, 8] } });
    for (const seat of ["b", null]) {
      const seen = TRAIN.seenBy!(drew, seat);
      expect(seen.last!.domino).toBeNull();
      expect(JSON.stringify(seen)).not.toContain("[7,8]");
      expect(seen.hands.a).toBeNull();
      expect(seen.counts).toEqual({ a: 2, b: 1, c: 1 });
    }
    expect(TRAIN.seenBy!({ ...drew, turn: null }, "b").hands.a).toEqual([[1, 2], [7, 8]]);
  });
});

describe("TRAIN-19: villagers", () => {
  it("play the most dots that fit, their own train first, and draw when nothing does", () => {
    const t = table({ hands: { a: [[1, 6], [6, 11], [12, 12]], b: [[1, 1]], c: [[2, 2]] } });
    expect(villagerMove(t, "a")).toEqual(play([6, 11], "a"));
    expect(villagerMove({ ...t, turn: "b" }, "b")).toEqual(draw);
    // From what they may see.
    expect(villagerMove(TRAIN.seenBy!(t, "a"), "a")).toEqual(play([6, 11], "a"));
  });
  it("whole games always end, with every domino somewhere and every train matching", () => {
    for (const n of TRAIN.players) {
      const turns: number[] = [];
      let nobody = 0;
      const games = process.env.TRAIN_GAMES ? Number(process.env.TRAIN_GAMES) : 40;
      for (let g = 0; g < games; g++) {
        const random = from(g * 104729 + n);
        let now = TRAIN.start(seatsOf(n), {}, random);
        let took = 1;
        while (now.turn) {
          const seat = now.turn;
          if (now.cover) expect(isDouble(now.trains[now.cover]!.at(-1)!)).toBe(true);
          now = TRAIN.move(now, seat, villagerMove(now, seat))!;
          expect(now).not.toBeNull();
          if (now.turn !== seat) took++;
          expect(took).toBeLessThan(1000);
        }
        expect(Object.values(now.hands).flatMap((h) => h!).length + now.boneyard.length + Object.values(now.trains).flat().length).toBe(90);
        for (const train of Object.values(now.trains)) train.forEach((d, i) => expect(d[0]).toBe(i ? train[i - 1]![1] : now.center));
        if (!now.winner) expect(now.seats.some((s) => canPlay({ ...now, open: now.seats }, s))).toBe(false);
        turns.push(took);
        if (!now.winner) nobody++;
      }
      turns.sort((a, b) => a - b);
      if (process.env.TRAIN_GAMES) process.stderr.write(`${[n, "players:", turns[games >> 1], "turns, 9 in 10 under", turns[Math.floor(games * 0.9)], "nobody out", Math.round((100 * nobody) / games), "%"].join(" ")}\n`);
    }
  });
});
