import { balance } from "@shared/balance";
import type { Card } from "@shared/types";
import { describe, expect, it } from "vitest";
import { POKER, type PokerMove, type PokerPlay, blindsOf, choices, endSeconds, inHand, potOf, villagerMove, winnerOf } from "../src/poker/game";
import { DECK, HANDS, nameOf, scoreOf, shuffled } from "../src/poker/hands";
import { Room } from "../src/rooms/room";
import { Network, Server, depsFor, person, seconds } from "./helpers/pretendPhones";
import { vi } from "vitest";

// Covers docs/design/poker.md: the rules, and ROOM-26, what each phone is told.

const P = balance.poker;
let seed = 5;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
/** "Ah 10s": A of hearts, 10 of spades. */
const cards = (text: string): Card[] =>
  text.split(" ").map((t) => ({ rank: t.slice(0, -1) as Card["rank"], suit: ({ h: "hearts", d: "diamonds", c: "clubs", s: "spades" } as const)[t.at(-1) as "h"] }));
const begin = (n: number, chips?: number[]): PokerPlay => {
  const seats = ["Ana", "Ben", "Cat", "Dan", "Eve", "Fay", "Gus", "Hal"].slice(0, n);
  const play = POKER.start(seats, {}, () => 0);
  return POKER.deal!({ ...play, dealer: seats.at(-1)!, ...(chips && { chips: Object.fromEntries(seats.map((s, i) => [s, chips[i]!])) }) }, random);
};
const go = (play: PokerPlay, ...moves: (PokerMove | "fold" | "call" | number)[]): PokerPlay =>
  moves.reduce<PokerPlay>((p, m) => {
    const move: PokerMove = typeof m === "number" ? { do: "raise", to: m } : typeof m === "string" ? { do: m } : m;
    const next = POKER.move(p, p.turn!, move);
    if (!next) throw new Error(`${p.turn} can't ${JSON.stringify(move)}`);
    return next;
  }, play);
const chipsIn = (p: PokerPlay) => Object.values(p.chips).reduce((a, b) => a + b, 0) + potOf(p);
/** Sets who holds what and what comes on the table. */
const stack = (p: PokerPlay, hands: Record<string, string>, table: string): PokerPlay => ({ ...p, cards: Object.fromEntries(Object.entries(hands).map(([s, c]) => [s, cards(c)])), deck: cards(table) });

describe("POKER-2: which hand wins", () => {
  const order = [
    ["2h 4d 6c 8s 10h Qd Ac", "High card"],
    ["2h 2d 6c 8s 10h Qd Ac", "Pair"],
    ["2h 2d 6c 6s 10h Qd Ac", "Two pair"],
    ["2h 2d 2c 6s 10h Qd Ac", "Three of a kind"],
    ["Ah 2d 3c 4s 5h Qd Kc", "Straight"],
    ["2h 4h 6h 8h 10h Qd Ac", "Flush"],
    ["2h 2d 2c 6s 6h Qd Ac", "Full house"],
    ["2h 2d 2c 2s 6h Qd Ac", "Four of a kind"],
    ["5h 6h 7h 8h 9h Ad Ac", "Straight flush"],
  ] as const;
  it("each kind beats the one before", () => {
    expect(order.map(([c]) => nameOf(scoreOf(cards(c))))).toEqual([...HANDS]);
    const scores = order.map(([c]) => scoreOf(cards(c)));
    expect([...scores].sort((a, b) => a - b)).toEqual(scores);
  });
  it.each([
    ["the higher pair", "9h 9d 2c 3s 5h", "8h 8d Ac Ks Qh"],
    ["the same pair, by the next card", "9h 9d Ac 3s 5h", "9c 9s Kc Qs Jh"],
    ["the higher of two pairs", "Ah Ad 2c 2s 5h", "Kh Kd Qc Qs Jh"],
    ["a 6-high straight over an ace-to-5", "2h 3d 4c 5s 6h", "Ah 2d 3c 4s 5h"],
    ["an ace-high straight over a king-high", "10h Jd Qc Ks Ah", "9h 10d Jc Qs Kh"],
    ["a full house by its three", "3h 3d 3c 2s 2h", "2h 2d 2c As Ah"],
    ["a flush by its highest card", "Ah 3h 4h 5h 7h", "Ks Qs Js 9s 8s"],
  ])("%s", (_what, better, worse) => expect(scoreOf(cards(better))).toBeGreaterThan(scoreOf(cards(worse))));
  it("only the best five count, so the table can be everyone's hand", () => {
    const table = "10h Jd Qc Ks Ah";
    expect(scoreOf(cards(`${table} 2c 3d`))).toBe(scoreOf(cards(`${table} 9c 9d`)));
    // Two threes make a full house; three pairs only the best two.
    expect(nameOf(scoreOf(cards("5h 5d 5c 8s 8h 8d Ac")))).toBe("Full house");
    expect(scoreOf(cards("5h 5d 8c 8s Jh Jd Ac"))).toBe(scoreOf(cards("3h 4d 8c 8s Jh Jd Ac")));
  });
});

describe("POKER-14: the deck", () => {
  it("has 52 different cards, and every place gets every card as often", () => {
    expect(new Set(DECK.map((c) => c.rank + c.suit)).size).toBe(52);
    const first = new Map<string, number>();
    for (let i = 0; i < 26_000; i++) {
      const c = shuffled(DECK, Math.random)[0]!;
      first.set(c.rank + c.suit, (first.get(c.rank + c.suit) ?? 0) + 1);
    }
    expect(first.size).toBe(52);
    // 500 each, give or take: 7 times the usual spread.
    for (const n of first.values()) expect(Math.abs(n - 500)).toBeLessThan(160);
  });
});

describe("POKER-1, POKER-3, POKER-4: chips, dealer and blinds", () => {
  it("everyone starts with the same, the two after the dealer pay, and the next one speaks", () => {
    const p = begin(4);
    expect([p.dealer, p.bets, p.turn, p.hand]).toEqual(["Ana", { Ben: 1, Cat: 2 }, "Dan", 1]);
    expect(p.chips).toEqual({ Ana: 200, Ben: 199, Cat: 198, Dan: 200 });
    expect([P.chips, P.blinds[0]]).toEqual([200, [1, 2]]);
  });
  it("with two left the dealer pays the small one and speaks first, but last after the flop", () => {
    const p = begin(2);
    expect([p.dealer, p.bets, p.turn]).toEqual(["Ana", { Ana: 1, Ben: 2 }, "Ana"]);
    expect(go(p, "call", "call").turn).toBe("Ben");
  });
  it("the dealer moves on by one, past anyone who's out", () => {
    const p = go(begin(3), "fold", "fold");
    expect(POKER.deal!(p, random).dealer).toBe("Ben");
    expect(POKER.deal!({ ...p, chips: { ...p.chips, Ben: 0 } }, random).dealer).toBe("Cat");
  });
  it("blinds go up every few hands, and the last stay", () => {
    expect([1, P.handsPerLevel, P.handsPerLevel + 1].map((n) => blindsOf(n))).toEqual([P.blinds[0], P.blinds[0], P.blinds[1]]);
    expect(blindsOf(999)).toEqual(P.blinds.at(-1));
  });
  it("someone who can't pay a whole blind is all in with what they have", () => {
    const p = begin(3, [200, 200, 1]);
    expect(p.chips.Cat).toBe(0);
    expect(p.toCall).toBe(2);
  });
});

describe("POKER-2, POKER-5: betting", () => {
  it("a flop of three, a turn and a river, with a round for each", () => {
    let p = go(begin(3), "call", "call", "call");
    expect(p.table).toHaveLength(3);
    expect(p.turn).toBe("Ben");
    p = go(p, "call", "call", "call");
    expect(p.table).toHaveLength(4);
    p = go(p, "call", "call", "call");
    expect(p.table).toHaveLength(5);
    p = go(p, "call", "call", "call");
    expect([p.dealt, p.last!.table.length, p.last!.bet]).toEqual([false, 5, 5]);
  });
  it("the big blind may still raise when everyone only called", () => {
    const p = go(begin(3), "call", "call");
    expect([p.turn, p.table.length, choices(p, "Cat")]).toEqual(["Cat", 0, { call: 0, raise: { from: 4, to: 200 } }]);
  });
  it("a raise is at least the last one, a whole number, and no more than you have; everyone then answers", () => {
    const p = go(begin(3), 10);
    expect(choices(p, "Ben")).toEqual({ call: 9, raise: { from: 18, to: 200 } });
    for (const to of [17, 18.5, 201, NaN]) expect(POKER.move(p, "Ben", { do: "raise", to })).toBeNull();
    expect(go(p, 18, "fold").turn).toBe("Ana");
  });
  it("all in for less than a raise doesn't let those who spoke raise again", () => {
    const p = go(begin(3, [200, 15, 200]), 10, 15, "call");
    expect(p.turn).toBe("Ana");
    expect(choices(p, "Ana")).toEqual({ call: 5, raise: null });
  });
  it("with nobody left to answer, there's no raising", () => {
    const p = go(begin(2, [200, 50]), "call", 50);
    expect(choices(p, "Ana")).toEqual({ call: 48, raise: null });
  });
  it("refuses anyone else's turn and what isn't a move", () => {
    const p = begin(3);
    expect(POKER.move(p, "Ben", { do: "call" })).toBeNull();
    for (const junk of [null, 5, {}, { do: "win" }, { do: "raise" }]) expect(POKER.move(p, "Ana", junk)).toBeNull();
  });
});

describe("POKER-6, POKER-7: who gets the pot", () => {
  it("the last one left takes it, and shows nothing", () => {
    const p = go(begin(3), "fold", "fold");
    expect(p.last).toMatchObject({ shown: {}, wins: [{ seat: "Cat", chips: 3, name: null }] });
    expect(p.chips).toEqual({ Ana: 200, Ben: 199, Cat: 201 });
    expect(endSeconds(p.last!)).toBe(P.foldedSeconds);
  });
  it("all in: a short stack wins only what each matched, and the rest is a side pot", () => {
    // Cat has 30 and the best hand; Ana beats Ben for the rest.
    const p = stack(begin(3, [100, 100, 30]), { Ana: "Kh Kd", Ben: "Qh Qd", Cat: "Ah Ad" }, "2c 3d 7s 9c Js");
    const end = go(p, 100, "call", "call");
    expect(end.chips).toEqual({ Ana: 140, Ben: 0, Cat: 90 });
    expect(end.last!.wins).toEqual([{ seat: "Cat", chips: 90, name: "Pair" }, { seat: "Ana", chips: 140, name: "Pair" }]);
    expect(Object.keys(end.last!.shown).sort()).toEqual(["Ana", "Ben", "Cat"]);
    // No betting left: the whole table came at once, and is shown round by round.
    expect([end.last!.bet, endSeconds(end.last!)]).toEqual([0, P.shownSeconds + 3 * P.dealSeconds]);
  });
  it("what nobody could match comes back, and isn't called a win", () => {
    const p = stack(begin(2, [200, 50]), { Ana: "2h 3d", Ben: "Ah Ad" }, "Kc Kd 9s 8c 5s");
    const end = go(p, 200, "call");
    expect(end.chips).toEqual({ Ana: 150, Ben: 100 });
    expect(end.last!.wins).toEqual([{ seat: "Ben", chips: 100, name: "Two pair" }]);
  });
  it("equal hands split it, and the odd chip goes to the first after the dealer", () => {
    const p = stack(begin(3), { Ana: "2h 3d", Ben: "2c 3s", Cat: "4h 5d" }, "10h Jd Qc Ks Ah");
    let end = go(p, 5, "call", "fold"); // 5 + 5 + 2
    while (end.dealt) end = go(end, "call");
    expect(end.last!.wins.map((w) => w.chips)).toEqual([6, 6]);
    const odd = stack({ ...begin(3), put: { Ana: 0, Ben: 1, Cat: 3 } }, { Ana: "2h 3d", Ben: "2c 3s", Cat: "4h 5d" }, "10h Jd Qc Ks Ah");
    let last = go(odd, 5, "call", "fold");
    while (last.dealt) last = go(last, "call");
    expect(last.last!.wins).toEqual([{ seat: "Ben", chips: 7, name: "Straight" }, { seat: "Ana", chips: 6, name: "Straight" }]);
  });
});

describe("POKER-8, POKER-9: time, going out and leaving", () => {
  it("time running out checks if it can, and folds if not", () => {
    expect(POKER.turnSeconds).toBe(P.turnSeconds);
    const p = begin(3);
    expect(POKER.pass(p, "Ana").folded).toEqual(["Ana"]);
    const flop = go(p, "call", "call", "call");
    expect(POKER.pass(flop, "Ben")).toMatchObject({ folded: [], turn: "Cat" });
    expect(POKER.pass(flop, "Ana")).toBe(flop);
  });
  it("blinds that put everyone all in are a hand too: each such hand is kept to be shown, and the game goes on", () => {
    let longest = 0;
    for (let i = 0; i < 60; i++) {
      const late = { ...begin(2), chips: { Ana: 30, Ben: 170 }, dealt: false, cards: {}, put: {}, bets: {}, hand: 40, turn: null };
      const p = POKER.deal!(late, random);
      // Nobody could say a thing until one had it all.
      expect([p.turn, chipsIn(p), winnerOf(p) !== null]).toEqual([null, 200, true]);
      expect(p.ends.map((e) => e.hand)).toEqual(p.ends.map((_, n) => 41 + n));
      expect(POKER.seconds(late, null, p)).toBe(p.ends.reduce((n, e) => n + endSeconds(e), 0));
      longest = Math.max(longest, p.ends.length);
    }
    expect(longest).toBeGreaterThan(1);
  });
  it("a leaver folds and takes their chips out of the game", () => {
    const p = POKER.leave(begin(3), "Ana");
    expect([p.turn, p.chips.Ana, inHand(p)]).toEqual(["Ben", 0, ["Ben", "Cat"]]);
    const end = POKER.leave(p, "Cat"); // not their turn, but only Ben is left
    expect([end.dealt, winnerOf(end), end.chips.Ben]).toEqual([false, "Ben", 202]);
    expect(POKER.turn(POKER.deal!(end, random))).toBeNull();
    expect(POKER.leave(p, "Zed")).toBe(p);
  });
  it("a round waiting only for the one who left goes on", () => {
    const p = go(begin(3), "call", "call"); // Cat, the big blind, still to speak
    expect(POKER.leave(p, "Cat").table).toHaveLength(3);
  });
});

describe("POKER-10, POKER-13: villagers", () => {
  const all = new Map([["Ana", "lola"], ["Ben", "gill"], ["Cat", "rocky"]] as const);
  it("raise what's good more than what's bad, and fold what's bad to a big bet", () => {
    const count = (hand: string, bet: number) => {
      const seen = { fold: 0, call: 0, raise: 0 };
      for (let i = 0; i < 150; i++) seen[villagerMove(stack(go(begin(2), bet), { Ana: "2h 3d", Ben: hand }, "Kc Kd 9s 8c 5s"), "Ben", random).do]++;
      return seen;
    };
    const [good, bad] = [count("As Ah", 60), count("2c 7d", 60)];
    expect(good.fold).toBe(0);
    expect(good.raise).toBeGreaterThan(bad.raise);
    expect(bad.fold).toBeGreaterThan(50);
  });
  it("only look at their own cards", () => {
    const p = begin(3);
    const blind = POKER.seenBy!(p, "Ana");
    seed = 99;
    const seen = villagerMove(p, "Ana", random);
    seed = 99;
    expect(villagerMove(blind, "Ana", random)).toEqual(seen);
  });
  it("the hand that put the last person out is seen; then the rest is played at once", () => {
    const p = { ...begin(3), chips: { Ana: 0, Ben: 300, Cat: 297 }, cards: { Ben: cards("2h 3d"), Cat: cards("4h 5d") } };
    const some = new Map([...all].filter(([s]) => s !== "Ana"));
    expect(POKER.skip(p, some, random)).toBe(p);
    const end = POKER.skip({ ...p, moves: 1, turn: "Ben" }, some, random);
    expect([POKER.turn(end), winnerOf(end) !== null, chipsIn(end)]).toEqual([null, true, 600]);
    const person = { ...begin(3), moves: 1 };
    expect(POKER.skip(person, some, random)).toBe(person);
  });
  it("whole games never lose or make a chip, and end with one holding all", () => {
    for (const n of [2, 5, 8]) {
      let p = begin(n);
      let moves = 0;
      while (p.turn && moves++ < 5000) {
        const { move } = POKER.villager(p, p.turn, "lola", random);
        p = POKER.deal!(POKER.move(p, p.turn, move)!, random);
        expect(chipsIn(p)).toBe(n * P.chips);
      }
      expect(p.chips[winnerOf(p)!]).toBe(n * P.chips);
    }
  });
});

describe("POKER-12, ROOM-26: nobody is told another's cards", () => {
  it("a play as one may see it has only their own", () => {
    const p = begin(3);
    const seen = POKER.seenBy!(p, "Ben");
    expect([seen.cards.Ben, seen.cards.Ana, seen.cards.Cat, seen.deck]).toEqual([p.cards.Ben, null, null, []]);
    expect(Object.values(POKER.seenBy!(p, null).cards)).toEqual([null, null, null]);
  });
  it("whole games between phones: no message to a phone holds another's cards or the deck", async () => {
    vi.useFakeTimers();
    localStorage.clear();
    const [server, network] = [new Server(), new Network()];
    const deps = (name: string) => ({ ...depsFor(name, server, network), games: { poker: POKER }, random });
    const h = Room.create(deps("Hana"), person("Hana"));
    await h.showCode();
    const joining = Room.join(deps("Ana"), person("Ana"), "abc234");
    await seconds(8);
    const a = await joining;
    h.addVillager("lola");
    h.pickGame("poker");
    h.start();
    const mine = (c: Card) => c.rank + c.suit;
    let checked = 0;
    for (let i = 0; i < 400 && h.get().state.stage === "playing"; i++) {
      await seconds(1);
      const truth = h.get().state.play as PokerPlay | null;
      const seen = a.get().state.play as PokerPlay | null;
      if (!truth || !seen) break;
      expect(seen.deck).toEqual([]);
      for (const [seat, c] of Object.entries(seen.cards)) if (seat !== "Ana") expect(c).toBeNull();
      if (truth.hand === seen.hand && seen.cards.Ana) expect(seen.cards.Ana.map(mine)).toEqual(truth.cards.Ana!.map(mine));
      // What the friend's phone keeps for later says no more.
      const kept = JSON.parse(localStorage.getItem("peachy-room:ana")!) as { state: { play: PokerPlay } };
      expect(Object.entries(kept.state.play.cards).filter(([s, c]) => s !== "Ana" && c)).toEqual([]);
      checked++;
      for (const r of [h, a]) if ((r.get().state.play as PokerPlay).turn === r.get().me) r.move({ do: "call" });
    }
    expect(checked).toBeGreaterThan(10);
    h.pause();
    a.pause();
    vi.useRealTimers();
  }, 30_000);
});
