import { balance } from "../shared/balance";
import type { RandomInt } from "./character";
import type { Card, CardRank, CardSuit, SlotSymbol } from "../shared/types";

// Lola Stakes's casino, docs/design/casino.md. Pure: no I/O. Every number is the user's
// (2026-12-19).

/** Rule 1: what a play costs. */
export const PLAY_GOLD = balance.casino.playGold;
export const PLAY_ENERGY = balance.casino.playEnergy;
/** Rule 2: what a win pays back. */
export const WIN_GOLD = balance.casino.winGold;

// Slots (rule 3).

export const SLOT_SYMBOLS: readonly SlotSymbol[] = ["strawberry", "peach", "pumpkin", "trout", "egg"];
/** The lowest d100 that wins a spin (51 to 100: half the time). */
export const SLOTS_WIN_FROM = balance.casino.slotsWinFrom;

/** A spin: the d100 decides; a win shows three of a kind, a loss never does. */
export function spinSlots(r: RandomInt): { d100: number; win: boolean; reels: [SlotSymbol, SlotSymbol, SlotSymbol] } {
  const d100 = r(100) + 1;
  const n = SLOT_SYMBOLS.length;
  if (d100 >= SLOTS_WIN_FROM) {
    const s = SLOT_SYMBOLS[r(n)]!;
    return { d100, win: true, reels: [s, s, s] };
  }
  const a = r(n);
  const b = r(n);
  let c = r(n);
  // Three the same would look like a win: move the last reel to another picture.
  if (a === b && b === c) c = (c + 1 + r(n - 1)) % n;
  return { d100, win: false, reels: [SLOT_SYMBOLS[a]!, SLOT_SYMBOLS[b]!, SLOT_SYMBOLS[c]!] };
}

// Blackjack (rule 4).

const RANKS: readonly CardRank[] = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS: readonly CardSuit[] = ["hearts", "diamonds", "clubs", "spades"];
/** The dealer draws until this total or more. */
export const DEALER_STANDS_ON = balance.casino.dealerStandsOn;

/** A fresh 52-card deck, shuffled (Fisher–Yates with the given dice). */
export function shuffledDeck(r: RandomInt): Card[] {
  const deck: Card[] = SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit })));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = r(i + 1);
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  return deck;
}

/** A hand's best total: aces count 11 unless that would go over 21. */
export function handTotal(cards: readonly Card[]): number {
  let total = 0;
  let aces = 0;
  for (const { rank } of cards) {
    if (rank === "A") {
      aces++;
      total += 11;
    } else total += rank === "J" || rank === "Q" || rank === "K" ? 10 : Number(rank);
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return total;
}

export type HandStatus = "active" | "won" | "lost" | "bust";

export interface HandState {
  deck: Card[];
  player: Card[];
  dealer: Card[];
  status: HandStatus;
}

/** The dealer's turn and the result, once the player stands (or has 21 from the deal). */
function finish(state: HandState): HandState {
  const deck = [...state.deck];
  const dealer = [...state.dealer];
  while (handTotal(dealer) < DEALER_STANDS_ON) dealer.push(deck.shift()!);
  const you = handTotal(state.player);
  const them = handTotal(dealer);
  return { deck, player: state.player, dealer, status: them > 21 || you > them ? "won" : "lost" };
}

/** A new hand: two cards each, dealt in turn. Two cards making 21 stand at once. */
export const dealHand = (r: RandomInt): HandState => dealFrom(shuffledDeck(r));

/** Deals from a deck in order: you, the dealer, you, the dealer. */
export function dealFrom(deck: readonly Card[]): HandState {
  const [p1, d1, p2, d2, ...rest] = deck;
  const state: HandState = { deck: rest, player: [p1!, p2!], dealer: [d1!, d2!], status: "active" };
  return handTotal(state.player) === 21 ? finish(state) : state;
}

/** A move on an open hand: Hit takes a card (over 21 busts; exactly 21 stands), Stand ends the turn. */
export function playMove(state: HandState, action: "hit" | "stand"): HandState {
  if (state.status !== "active") return state;
  if (action === "stand") return finish(state);
  const [card, ...deck] = state.deck;
  const player = [...state.player, card!];
  const total = handTotal(player);
  if (total > 21) return { deck, player, dealer: state.dealer, status: "bust" };
  const next = { deck, player, dealer: state.dealer, status: "active" as const };
  return total === 21 ? finish(next) : next;
}

/** Peachies a finished hand pays back. */
export const handPays = (status: HandStatus): number => (status === "won" ? WIN_GOLD : 0);
