import type { Card, CardRank, CardSuit } from "@shared/types";

// Which poker hand beats which, docs/design/poker.md (POKER-2).

const RANKS: readonly CardRank[] = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const SUITS: readonly CardSuit[] = ["hearts", "diamonds", "clubs", "spades"];
/** A whole deck, in order. */
export const DECK: readonly Card[] = SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit })));
/** Worst to best. */
export const HANDS = ["High card", "Pair", "Two pair", "Three of a kind", "Straight", "Flush", "Full house", "Four of a kind", "Straight flush"] as const;

/** Every order as likely as the next (POKER-14). */
export function shuffled(cards: readonly Card[], random: () => number): Card[] {
  const deck = [...cards];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  return deck;
}

/** The highest card of a straight in these ranks (bit 2 is a 2, bit 14 an ace), or 0. */
function straightIn(ranks: number): number {
  const low = ranks & (1 << 14) ? ranks | 2 : ranks; // an ace is a 1 too
  for (let high = 14; high >= 5; high--) if (((low >> (high - 4)) & 31) === 31) return high;
  return 0;
}

/** The best five of up to seven cards, as a number: a better hand has a higher one, and equal hands the same. */
export function scoreOf(cards: readonly Card[]): number {
  const many = new Array<number>(15).fill(0);
  const bySuit = [0, 0, 0, 0];
  const inSuit = [0, 0, 0, 0];
  let ranks = 0;
  for (const c of cards) {
    const r = RANKS.indexOf(c.rank) + 2;
    const s = SUITS.indexOf(c.suit);
    many[r]!++;
    ranks |= 1 << r;
    bySuit[s]! |= 1 << r;
    inSuit[s]!++;
  }
  /** The highest `n` ranks of these, leaving some out. */
  const top = (from: number, n: number, ...not: number[]): number[] => {
    const out: number[] = [];
    for (let r = 14; r >= 2 && out.length < n; r--) if (from & (1 << r) && !not.includes(r)) out.push(r);
    return out;
  };
  const worth = (hand: number, ...highs: number[]) => [0, 1, 2, 3, 4].reduce((n, i) => n * 15 + (highs[i] ?? 0), hand);
  const flush = inSuit.findIndex((n) => n >= 5);
  if (flush >= 0 && straightIn(bySuit[flush]!)) return worth(8, straightIn(bySuit[flush]!));
  const of = (n: number) => {
    const out: number[] = [];
    for (let r = 14; r >= 2; r--) if (many[r] === n) out.push(r);
    return out;
  };
  const [four] = of(4);
  if (four) return worth(7, four, ...top(ranks, 1, four));
  const threes = of(3);
  const pairs = of(2);
  if (threes.length && (threes.length > 1 || pairs.length)) return worth(6, threes[0]!, Math.max(threes[1] ?? 0, pairs[0] ?? 0));
  if (flush >= 0) return worth(5, ...top(bySuit[flush]!, 5));
  const straight = straightIn(ranks);
  if (straight) return worth(4, straight);
  if (threes.length) return worth(3, threes[0]!, ...top(ranks, 2, threes[0]!));
  if (pairs.length > 1) return worth(2, pairs[0]!, pairs[1]!, ...top(ranks, 1, pairs[0]!, pairs[1]!));
  if (pairs.length) return worth(1, pairs[0]!, ...top(ranks, 3, pairs[0]!));
  return worth(0, ...top(ranks, 5));
}
export const nameOf = (score: number): (typeof HANDS)[number] => HANDS[Math.floor(score / 15 ** 5)]!;
