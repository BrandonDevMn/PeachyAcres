import { describe, expect, it } from "vitest";
import { balance } from "../../src/shared/balance";
import { DEALER_STANDS_ON, PLAY_ENERGY, PLAY_GOLD, SLOT_SYMBOLS, WIN_GOLD, dealFrom, dealHand, handPays, handTotal, playMove, shuffledDeck, spinSlots } from "../../src/game/casino";
import type { Card, CardRank } from "../../src/shared/types";

// Covers docs/design/casino.md (the pure rules).

const dice = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length]!;
};
const c = (rank: CardRank, suit: Card["suit"] = "spades"): Card => ({ rank, suit });
/** A deck that deals these cards first (you, dealer, you, dealer, then the rest), padded with 2s. */
const deck = (...ranks: CardRank[]) => [...ranks.map((r) => c(r)), ...Array.from({ length: 20 }, () => c("2", "hearts"))];

describe("CASINO-2, CASINO-3: the cost and the slots", () => {
  it("2 Peachies and 5 energy a play; a win pays 3", () => {
    expect([PLAY_GOLD, PLAY_ENERGY, WIN_GOLD]).toEqual([2, 5, 3]);
    expect(SLOT_SYMBOLS).toEqual(["strawberry", "peach", "pumpkin", "trout", "egg"]);
  });

  it("51 or more wins with three of a kind", () => {
    expect(spinSlots(dice(50, 2))).toEqual({ d100: 51, win: true, reels: ["pumpkin", "pumpkin", "pumpkin"] });
  });

  it("50 or less loses, and never shows three of a kind", () => {
    expect(spinSlots(dice(49, 0, 1, 2))).toEqual({ d100: 50, win: false, reels: ["strawberry", "peach", "pumpkin"] });
    // The reels came up all eggs: the last one moves on (here by 1 + 0) and wraps round.
    expect(spinSlots(dice(0, 4, 4, 4, 0)).reels).toEqual(["egg", "egg", "strawberry"]);
    for (let seed = 0; seed < 200; seed++) {
      let x = seed;
      const r = (n: number) => (x = (x * 1103515245 + 12345) % 2147483648) % n;
      const spin = spinSlots(r);
      expect(spin.win).toBe(new Set(spin.reels).size === 1);
    }
  });
});

describe("CASINO-4, CASINO-5, CASINO-6: Blackjack", () => {
  it("a full shuffled deck", () => {
    const d = shuffledDeck(dice(3, 1, 4, 1, 5, 9, 2, 6));
    expect(d).toHaveLength(52);
    expect(new Set(d.map((x) => `${x.rank}${x.suit}`)).size).toBe(52);
    expect(dealHand(dice(0)).player).toHaveLength(2);
  });

  it("counts aces as 11 or 1, faces as 10", () => {
    expect(handTotal([c("A"), c("K")])).toBe(21);
    expect(handTotal([c("A"), c("A"), c("9")])).toBe(21);
    expect(handTotal([c("A"), c("9"), c("5")])).toBe(15);
    expect(handTotal([c("Q"), c("J"), c("2")])).toBe(22);
  });

  it("deals two each; 21 from the deal stands at once", () => {
    expect(dealFrom(deck("9", "5", "7", "6"))).toMatchObject({ player: [c("9"), c("7")], dealer: [c("5"), c("6")], status: "active" });
    // A-K for you; the dealer's 9+5 draws a 2 and a 2 (18) and stands: you win.
    expect(dealFrom(deck("A", "9", "K", "5"))).toMatchObject({ status: "won", dealer: [c("9"), c("5"), c("2", "hearts"), c("2", "hearts")] });
  });

  it("Hit takes a card; over 21 busts", () => {
    const hand = dealFrom(deck("10", "9", "6", "8", "3", "K"));
    const hit = playMove(hand, "hit");
    expect(hit).toMatchObject({ status: "active", player: [c("10"), c("6"), c("3")] });
    expect(playMove(hit, "hit").status).toBe("bust");
  });

  it("hitting to exactly 21 stands at once", () => {
    // 10 + 6 + 5 = 21 stands by itself; the dealer's K + 8 = 18 stands too: you win.
    expect(playMove(dealFrom(deck("10", "K", "6", "8", "5")), "hit")).toMatchObject({ status: "won", dealer: [c("K"), c("8")] });
  });

  it(`the dealer draws to ${DEALER_STANDS_ON}; higher wins, ties lose, a dealer bust wins`, () => {
    expect(playMove(dealFrom(deck("10", "10", "9", "7")), "stand").status).toBe("won"); // 19 vs 17
    expect(playMove(dealFrom(deck("10", "10", "8", "8")), "stand").status).toBe("lost"); // 18 vs 18: ties lose
    expect(playMove(dealFrom(deck("10", "10", "7", "8")), "stand").status).toBe("lost"); // 17 vs 18
    expect(playMove(dealFrom([c("10"), c("10"), c("7"), c("6"), c("K")]), "stand").status).toBe("won"); // dealer 16 + K busts
  });

  it("a finished hand doesn't move; only a win pays", () => {
    const over = playMove(dealFrom(deck("10", "10", "9", "7")), "stand");
    expect(playMove(over, "hit")).toBe(over);
    expect([handPays("won"), handPays("lost"), handPays("bust"), handPays("active")]).toEqual([3, 0, 0, 0]);
  });
});

describe("LIB-13: the Blackjack odds the library gives", () => {
  it("hitting until 14 or more wins about 42 hands in 100", () => {
    const { standOn, wins } = balance.workedOut.blackjack;
    let seed = 20261224;
    const dice = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
    const hands = 40000;
    let won = 0;
    for (let i = 0; i < hands; i++) {
      let hand = dealHand(dice);
      while (hand.status === "active") hand = playMove(hand, handTotal(hand.player) < standOn ? "hit" : "stand");
      if (hand.status === "won") won++;
    }
    expect(Math.abs((100 * won) / hands - wins)).toBeLessThan(1);
  });
});
