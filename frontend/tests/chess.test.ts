import { balance } from "@shared/balance";
import { describe, expect, it } from "vitest";
import { CHESS, type ChessPlay, villagerStep } from "../src/chess/game";
import { type Position, START, after, bare, inCheck, squareName, steps, tooFew } from "../src/chess/rules";

// Covers docs/design/chess.md: the rules.

/** A position from the usual notation (FEN). */
function fen(text: string): Position {
  const [rows, side, castle, passed] = text.split(" ") as [string, "w" | "b", string, string];
  return { board: rows.replace(/\//g, "").replace(/\d/g, (n) => ".".repeat(Number(n))), side, castle: castle === "-" ? "" : castle, passed: passed === "-" ? -1 : at(passed) };
}
const at = (name: string) => (8 - Number(name[1])) * 8 + "abcdefgh".indexOf(name[0]!);
const begin = (now: Position = START): ChessPlay => ({ ...CHESS.start(["Ana", "Ben"], { Ana: "w", Ben: "b" }, () => 0), now });
/** Plays "e2e4 e7e5 …", or stops at the first that isn't allowed. */
function play(moves: string, from = begin()): ChessPlay {
  let now = from;
  for (const m of moves.split(" ")) {
    const next = CHESS.move(now, CHESS.turn(now)!, { from: at(m.slice(0, 2)), to: at(m.slice(2, 4)), ...(m[4] && { promote: m[4] }) });
    if (!next) throw new Error(`${m} isn't allowed`);
    now = next;
  }
  return now;
}
const count = (now: Position, deep: number): number => (deep === 1 ? steps(now).length : steps(now).reduce((n, s) => n + count(after(now, s), deep - 1), 0));

describe("CHESS-2: the usual rules, all of them", () => {
  // The published number of ways to play on from well-known positions, which every chess program checks itself against.
  it.each([
    ["the start", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -", 3, 8902],
    ["castling, taking in passing and pins", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -", 3, 97862],
    ["a rook ending", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -", 4, 43238],
    ["promotions", "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -", 3, 9467],
    ["promoting by taking", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -", 3, 62379],
  ])("counts every way on from %s", (_name, position, deep, ways) => expect(count(fen(position), deep)).toBe(ways), 60_000);
  it("refuses what isn't allowed, and anyone else's move", () => {
    const now = begin();
    expect(CHESS.move(now, "Ana", { from: at("e2"), to: at("e5") })).toBeNull();
    expect(CHESS.move(now, "Ben", { from: at("e7"), to: at("e5") })).toBeNull();
    expect(CHESS.move(now, "Cat", { resign: true })).toBeNull();
    for (const junk of [null, "e2e4", {}, { from: "x" }]) expect(CHESS.move(now, "Ana", junk)).toBeNull();
    // Leaving the king in check.
    expect(() => play("e2e4 e7e5 d1h5 e8e7 h5e5 a7a6")).toThrow("a7a6 isn't allowed");
  });
  it("taking in passing takes the pawn that was passed, and keeps it for the count of what's taken", () => {
    const now = play("e2e4 a7a6 e4e5 d7d5 e5d6");
    expect(now.now.board[at("d5")]).toBe(".");
    expect(now.taken).toBe("p");
  });
});

describe("CHESS-1: two sides", () => {
  it("whoever picked White starts, whatever their seat", () => {
    const now = CHESS.start(["Ana", "Ben"], { Ana: "b", Ben: "w" }, () => 0);
    expect(now.seats).toEqual({ w: "Ben", b: "Ana" });
    expect(CHESS.turn(now)).toBe("Ben");
    expect(CHESS.players).toEqual([2]);
  });
});

describe("CHESS-3: a pawn at the end", () => {
  const near = begin(fen("7k/P7/8/8/8/8/8/K7 w - -"));
  it("needs a choice, and becomes it", () => {
    expect(CHESS.move(near, "Ana", { from: at("a7"), to: at("a8") })).toBeNull();
    expect(CHESS.move(near, "Ana", { from: at("a7"), to: at("a8"), promote: "k" })).toBeNull();
    for (const [p, piece] of [["q", "Q"], ["r", "R"], ["b", "B"], ["n", "N"]]) expect(play(`a7a8${p}`, near).now.board[0]).toBe(piece);
  });
});

describe("CHESS-4: time", () => {
  it("is the user's 60 seconds, for someone gone too", () => expect([balance.chess.turnSeconds, CHESS.turnSeconds, CHESS.awaySeconds]).toEqual([60, 60, 60]));
  it("running out loses, or draws against only a king", () => {
    const lost = CHESS.pass(begin(), "Ana");
    expect(lost.end).toEqual({ why: "Out of time", winner: "b" });
    expect(CHESS.turn(lost)).toBeNull();
    expect(CHESS.pass(begin(fen("7k/8/8/8/8/8/P7/K7 w - -")), "Ana").end).toEqual({ why: "Out of time, against only a king", winner: null });
    expect(CHESS.pass(lost, "Ana")).toBe(lost);
  });
});

describe("CHESS-5: draws come by themselves", () => {
  it("stalemate", () => expect(play("c6b6", begin(fen("k7/8/2Q5/8/8/8/8/7K w - -"))).end).toEqual({ why: "Stalemate", winner: null }));
  it("too few pieces: kings, one knight or bishop, or bishops on one color", () => {
    const few = (text: string) => tooFew(fen(`${text} w - -`).board);
    expect(["k7/8/8/8/8/8/8/7K", "k7/8/8/8/8/8/8/6NK", "k7/8/8/8/8/8/8/6BK", "kb6/8/8/8/8/8/8/3B3K"].map(few)).toEqual([true, true, true, false]);
    expect(few("k1b5/8/8/8/8/8/8/5B1K")).toBe(true);
    expect(["k7/8/8/8/8/8/P7/7K", "k7/8/8/8/8/8/8/5NNK", "k7/8/8/8/8/8/8/6RK"].map(few)).toEqual([false, false, false]);
    expect(play("a1a2", begin(fen("7k/8/8/8/8/8/r7/K7 w - -"))).end?.why).toBe("Not enough pieces");
  });
  it("the same position a third time", () => {
    const twice = "g1f3 g8f6 f3g1 f6g8";
    expect(play(twice).end).toBeNull();
    expect(play(`${twice} ${twice}`).end).toEqual({ why: "Same position three times", winner: null });
  });
  it("50 moves each with nothing taken and no pawn moved", () => {
    const now = { ...begin(fen("k7/8/8/8/8/8/R7/K7 w - -")), quiet: 98 };
    const one = play("a1b1", { ...now, now: { ...now.now, board: fen("k7/8/8/8/8/8/7R/K7 w - -").board } });
    expect(one.end).toBeNull();
    expect(play("a8b8", one).end?.why).toBe("50 moves without progress");
    expect(play("h2h8", { ...one, now: { ...one.now, side: "w" } }).quiet).toBe(100);
  });
});

describe("CHESS-6, CHESS-11: how else it ends", () => {
  it("checkmate", () => expect(play("f2f3 e7e5 g2g4 d8h4").end).toEqual({ why: "Checkmate", winner: "b" }));
  it("resigning is for your own turn, and leaving loses", () => {
    expect(CHESS.move(begin(), "Ben", { resign: true })).toBeNull();
    expect(CHESS.move(begin(), "Ana", { resign: true })!.end).toEqual({ why: "Resigned", winner: "b" });
    expect(CHESS.leave(begin(), "Ben").end).toEqual({ why: "Left", winner: "w" });
    expect(CHESS.leave(begin(), "Cat").end).toBeNull();
  });
});

describe("CHESS-10: villagers", () => {
  /** Dice that never say "at random". */
  const careful = () => 0.99;
  it("take what's free, see a checkmate in one, and don't give the queen away", () => {
    expect(villagerStep(begin(fen("k7/8/8/3q4/8/8/8/K2R4 w - -")), careful).to).toBe(at("d5"));
    const mate = villagerStep(begin(fen("k7/8/1K6/8/8/8/8/7R w - -")), careful);
    expect(play(`${squareName(mate.from)}${squareName(mate.to)}`, begin(fen("k7/8/1K6/8/8/8/8/7R w - -"))).end?.why).toBe("Checkmate");
  });
  it("often move at random", () => {
    const now = begin();
    expect(villagerStep(now, () => 0)).toEqual(steps(now.now)[0]);
    expect(balance.chess.villagerRandom).toBeGreaterThan(0);
  });
  it("whole games between two of them only make allowed moves, and end", () => {
    let seed = 7;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let g = 0; g < 4; g++) {
      let now = begin();
      let n = 0;
      while (!now.end && n++ < 1200) now = CHESS.move(now, CHESS.turn(now)!, CHESS.villager(now, "", "lola", random).move)!;
      expect(now.end).not.toBeNull();
      expect(CHESS.skip(now, new Map(), random)).toBe(now);
    }
  }, 60_000);
});

it("CHESS-7: knows a king in check", () => {
  expect(inCheck(play("e2e4 e7e5 d1h5 a7a6 h5f7").now, "b")).toBe(true);
  expect(bare(START.board, "w")).toBe(false);
  expect([CHESS.seconds(begin(), { from: 0, to: 1 }, begin()), CHESS.seconds(begin(), null, begin())]).toEqual([0.3, 0]);
});
