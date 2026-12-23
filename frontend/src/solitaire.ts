import type { Card, CardRank, CardSuit } from "@shared/types";
import { readPhone, writePhone } from "./phoneStore";

// Klondike solitaire's rules, docs/design/casino.md (CASINO-10, CASINO-11): pure functions. They live here
// and not on the server because the whole game is played on the phone (CASINO-13). A game is its
// shuffled deck and the moves so far; the table is worked out from them, so undo drops a move.

/** A card as 0 to 51: 13 to a suit, ace first. Odd suits are red. */
export type CardNo = number;
const SUITS: readonly CardSuit[] = ["spades", "hearts", "clubs", "diamonds"];
const RANKS: readonly CardRank[] = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const suitOf = (c: CardNo) => Math.floor(c / 13);
export const rankOf = (c: CardNo) => c % 13;
export const cardOf = (c: CardNo): Card => ({ rank: RANKS[rankOf(c)]!, suit: SUITS[suitOf(c)]! });

export interface Column {
  down: readonly CardNo[];
  up: readonly CardNo[];
}

/** The top card of each list is its last. */
export interface Table {
  stock: readonly CardNo[];
  waste: readonly CardNo[];
  /** How many cards each suit's pile holds, ace up. */
  piles: readonly number[];
  /** Which suit is on each of the four places, left to right: an ace takes the first free one. */
  places: readonly (number | null)[];
  columns: readonly Column[];
}

/** Where cards are picked up: the drawn card, a suit's pile, or a column with how many cards. */
export type From = { at: "waste" } | { at: "pile"; suit: number } | { at: "column"; column: number; count: number };
export type To = { at: "piles" } | { at: "column"; column: number };
/** "draw" turns the next card, or the drawn cards back over when the deck is empty. */
export type Move = "draw" | { from: From; to: To };

export interface Game {
  id: string;
  deck: CardNo[];
  moves: Move[];
}

/** A fair shuffle; `below(n)` gives 0 to n - 1. */
export function shuffled(below: (n: number) => number): CardNo[] {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) {
    const j = below(i + 1);
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  return deck;
}

/** Seven columns of 1 to 7 cards with the last face up; the other 24 are the deck. */
export function deal(deck: readonly CardNo[]): Table {
  let next = 0;
  const columns = Array.from({ length: 7 }, (_, i) => {
    const cards = deck.slice(next, (next += i + 1));
    return { down: cards.slice(0, -1), up: cards.slice(-1) };
  });
  return { stock: deck.slice(next), waste: [], piles: [0, 0, 0, 0], places: [null, null, null, null], columns };
}

/** The cards a pick-up would take, or null when it can't be taken. */
export function taken(t: Table, from: From): readonly CardNo[] | null {
  if (from.at === "waste") return t.waste.length ? t.waste.slice(-1) : null;
  if (from.at === "pile") return t.piles[from.suit] ? [from.suit * 13 + t.piles[from.suit]! - 1] : null;
  const up = t.columns[from.column]?.up ?? [];
  return from.count >= 1 && from.count <= up.length ? up.slice(-from.count) : null;
}

/** The table after a move, or null when the rules don't allow it. */
export function play(t: Table, move: Move): Table | null {
  if (move === "draw") {
    if (t.stock.length) return { ...t, stock: t.stock.slice(0, -1), waste: [...t.waste, t.stock.at(-1)!] };
    return t.waste.length ? { ...t, stock: [...t.waste].reverse(), waste: [] } : null;
  }
  const { from, to } = move;
  const cards = taken(t, from);
  if (!cards) return null;
  const first = cards[0]!;

  if (to.at === "piles") {
    if (cards.length !== 1 || from.at === "pile" || t.piles[suitOf(first)] !== rankOf(first)) return null;
  } else {
    if (from.at === "column" && from.column === to.column) return null;
    const target = t.columns[to.column];
    if (!target) return null;
    const last = target.up.at(-1);
    const fits = last === undefined ? rankOf(first) === 12 : rankOf(last) === rankOf(first) + 1 && suitOf(last) % 2 !== suitOf(first) % 2;
    if (!fits) return null;
  }

  const waste = from.at === "waste" ? t.waste.slice(0, -1) : t.waste;
  const piles = t.piles.map((n, suit) => n + (to.at === "piles" && suit === suitOf(first) ? 1 : 0) - (from.at === "pile" && suit === from.suit ? 1 : 0));
  const suit = suitOf(first);
  const free = t.places.indexOf(null);
  const places = t.places.map((on, i) => (to.at === "piles" && rankOf(first) === 0 && i === free ? suit : on === suit && piles[suit] === 0 ? null : on));
  const columns = t.columns.map((c, i) => {
    if (to.at === "column" && i === to.column) return { ...c, up: [...c.up, ...cards] };
    if (from.at !== "column" || i !== from.column) return c;
    const up = c.up.slice(0, -from.count);
    // The last face-up card gone: the one under it turns over.
    return up.length || !c.down.length ? { ...c, up } : { down: c.down.slice(0, -1), up: c.down.slice(-1) };
  });
  return { ...t, waste, piles, places, columns };
}

export const isWon = (t: Table) => t.piles.every((n) => n === 13);

/**
 * CASINO-18: every card on the table is face up, so the game can't be lost: the lowest card not on a pile is
 * either in the deck or at the end of its column (what's on top of a card is always lower).
 */
export const isAllUp = (t: Table) => !isWon(t) && t.columns.every((c) => !c.down.length);

/** CASINO-18: the moves that put the next card on its pile, turning the deck to reach it when no column has one. */
export function nextUp(table: Table): Move[] {
  const to = { at: "piles" } as const;
  for (let column = 0; column < 7; column++) {
    const move: Move = { from: { at: "column", column, count: 1 }, to };
    if (play(table, move)) return [move];
  }
  const moves: Move[] = [];
  const up: Move = { from: { at: "waste" }, to };
  for (let t: Table | null = table; t && moves.length < 60; t = play(t, "draw")) {
    if (play(t, up)) return [...moves, up];
    moves.push("draw");
  }
  return [];
}

/** The table a game is at, or null when its moves don't add up (a damaged save). */
export function tableOf(game: Pick<Game, "deck" | "moves">): Table | null {
  let t: Table | null = deal(game.deck);
  for (const move of game.moves) {
    t = play(t, move);
    if (!t) return null;
  }
  return t;
}

// CASINO-12: an unfinished game waits on this phone, each farmer's apart.

const saveKey = (farmer: string) => `peachy-solitaire:${farmer.toLowerCase()}`;

export function savedGame(farmer: string): Game | null {
  const game = readPhone<Game>(saveKey(farmer));
  try {
    const whole = game && typeof game.id === "string" && new Set(game.deck).size === 52 && game.deck.every((c) => Number.isInteger(c) && c >= 0 && c < 52);
    return whole && tableOf(game) ? game : null;
  } catch {
    return null;
  }
}

export const saveGame = (farmer: string, game: Game | null) => writePhone(saveKey(farmer), game);

/** PLAYER-16: a renamed farmer keeps their game. */
export function renameSavedGame(from: string, to: string): void {
  const game = savedGame(from);
  if (!game || saveKey(from) === saveKey(to)) return;
  saveGame(to, game);
  saveGame(from, null);
}
