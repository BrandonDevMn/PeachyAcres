import { balance } from "@shared/balance";
import type { Card } from "@shared/types";
import { POKER_PICTURES, menuIcon } from "../icons";
import type { LiveGame } from "../rooms/game";
import { DECK, type HANDS, nameOf, scoreOf, shuffled } from "./hands";

// Texas Hold'em, docs/design/poker.md: pure functions. The host's phone holds the whole play; the others get it through `seenBy`.

const P = balance.poker;
type By<T> = Readonly<Record<string, T>>;
/** How a hand ended. Everyone may see all of it. */
export interface HandEnd {
  hand: number;
  table: readonly Card[];
  /** How many of those were there before nobody could bet any more. */
  bet: number;
  /** POKER-7: the cards of everyone still in, or nobody's when the rest folded. */
  shown: By<readonly Card[]>;
  wins: readonly { seat: string; chips: number; name: (typeof HANDS)[number] | null }[];
  /** What everyone had after it. */
  chips: By<number>;
}
export interface PokerPlay {
  /** Everyone who started, around the table. */
  seats: readonly string[];
  /** In front of each, without what's bet. */
  chips: By<number>;
  /** POKER-3. */
  dealer: string;
  /** Counts from 1. */
  hand: number;
  /** False between two hands, until the host's phone deals. */
  dealt: boolean;
  /** Everyone in this hand. Null: not for this phone's eyes (POKER-12). */
  cards: By<readonly Card[] | null>;
  /** The rest of the deck: only on the host's phone. */
  deck: readonly Card[];
  table: readonly Card[];
  folded: readonly string[];
  /** This round, and the whole hand. */
  bets: By<number>;
  put: By<number>;
  /** What everyone must match, and the least a raise adds. */
  toCall: number;
  least: number;
  /** Who had their say since the last whole raise. */
  acted: readonly string[];
  /** Moves this hand. */
  moves: number;
  /** What each did last, this round. */
  did: By<string>;
  turn: string | null;
  last: HandEnd | null;
  /** Every hand the last move ended, to show one after the other: blinds alone can put everyone all in, and then the next is over at once. */
  ends: readonly HandEnd[];
}
export type PokerMove = { do: "fold" } | { do: "call" } | { do: "raise"; to: number };

const sum = (by: By<number>) => Object.values(by).reduce((a, b) => a + b, 0);
export const potOf = (play: PokerPlay): number => sum(play.put);
export const blindsOf = (hand: number): readonly [number, number] => P.blinds[Math.min(P.blinds.length - 1, Math.floor((hand - 1) / P.handsPerLevel))]!;
export const inHand = (play: PokerPlay): string[] => play.seats.filter((s) => s in play.cards && !play.folded.includes(s));
const withChips = (play: PokerPlay) => play.seats.filter((s) => play.chips[s]! > 0);
/** POKER-1: the one with all the chips, once there's only one. */
export const winnerOf = (play: PokerPlay): string | null => (!play.dealt && withChips(play).length === 1 ? withChips(play)[0]! : null);
/** Everyone around the table from the seat after `from`, and `from` last. */
function after(play: Pick<PokerPlay, "seats">, from: string): string[] {
  const at = play.seats.indexOf(from) + 1;
  return [...play.seats.slice(at), ...play.seats.slice(0, at)];
}

/** Chips from a player into the pot, as many as they have. */
function bet(play: PokerPlay, seat: string, chips: number): PokerPlay {
  const pays = Math.min(chips, play.chips[seat]!);
  const add = (by: By<number>, n: number) => ({ ...by, [seat]: (by[seat] ?? 0) + n });
  return { ...play, chips: add(play.chips, -pays), bets: add(play.bets, pays), put: add(play.put, pays) };
}

/** Deals until someone has something to say, or one has all the chips. */
function deal(play: PokerPlay, random: () => number): PokerPlay {
  let now = play;
  while (!now.dealt && withChips(now).length > 1) now = nextHand(now, random);
  return now;
}
/** POKER-2 to POKER-4: the next hand. */
function nextHand(play: PokerPlay, random: () => number): PokerPlay {
  const alive = withChips(play);
  const order = after(play, play.dealer).filter((s) => alive.includes(s));
  const dealer = order[0]!;
  const deck = shuffled(DECK, random);
  const hand = play.hand + 1;
  const [small, big] = blindsOf(hand);
  const around = after(play, dealer).filter((s) => alive.includes(s));
  // With two left the dealer pays the small blind.
  const [pays1, pays2] = alive.length === 2 ? [dealer, around[0]!] : [around[0]!, around[1]!];
  let now: PokerPlay = {
    ...play,
    dealer,
    hand,
    dealt: true,
    cards: Object.fromEntries(around.map((s) => [s, [deck.pop()!, deck.pop()!]])),
    deck,
    table: [],
    folded: [],
    bets: {},
    put: {},
    toCall: big,
    least: big,
    acted: [],
    moves: 0,
    did: { [pays1]: "Small blind", [pays2]: "Big blind" },
    turn: null,
  };
  now = bet(bet(now, pays1, small), pays2, big);
  return onward(now, pays2);
}

/** Who can still bet, and who has to before the round is over. */
function waiting(play: PokerPlay): string[] {
  const able = inHand(play).filter((s) => play.chips[s]! > 0);
  const most = (but: string) => Math.max(0, ...inHand(play).filter((s) => s !== but).map((s) => play.bets[s] ?? 0));
  // The only one with chips left has nothing to say once they match the others.
  if (able.length === 1) return (play.bets[able[0]!] ?? 0) >= most(able[0]!) ? [] : able;
  return able.filter((s) => !play.acted.includes(s) || (play.bets[s] ?? 0) < play.toCall);
}

/** What comes after `seat` did something: the next to say something, the next cards, or the end of the hand. */
function onward(play: PokerPlay, seat: string): PokerPlay {
  if (inHand(play).length === 1) return finish(play, play.table.length);
  const next = waiting(play);
  if (next.length > 0) return { ...play, turn: after(play, seat).find((s) => next.includes(s))! };
  const able = inHand(play).filter((s) => play.chips[s]! > 0);
  const left = 5 - play.table.length;
  if (left === 0 || able.length < 2) return finish({ ...play, table: [...play.table, ...play.deck.slice(0, left)], deck: play.deck.slice(left) }, play.table.length);
  const cards = play.table.length === 0 ? 3 : 1;
  const round = { ...play, table: [...play.table, ...play.deck.slice(0, cards)], deck: play.deck.slice(cards), bets: {}, acted: [], toCall: 0, least: blindsOf(play.hand)[1], did: {} };
  return onward(round, play.dealer);
}

/** POKER-6, POKER-7: the pots go to their winners. */
function finish(play: PokerPlay, bets: number): PokerPlay {
  const still = inHand(play);
  const won: Record<string, number> = {};
  const give = (seat: string, chips: number) => (won[seat] = (won[seat] ?? 0) + chips);
  const scores = Object.fromEntries(still.map((s) => [s, still.length > 1 ? scoreOf([...play.cards[s]!, ...play.table]) : 0]));
  const back: Record<string, number> = {};
  if (still.length === 1) give(still[0]!, potOf(play));
  else {
    let below = 0;
    const levels = [...new Set(still.map((s) => play.put[s] ?? 0))].sort((a, b) => a - b);
    for (const level of levels) {
      const top = level === levels.at(-1);
      // What a leaver put in above everyone else goes with the last pot.
      const pot = Object.values(play.put).reduce((n, p) => n + Math.max(0, (top ? p : Math.min(p, level)) - below), 0);
      const able = still.filter((s) => (play.put[s] ?? 0) >= level);
      if (able.length === 1) back[able[0]!] = pot; // nobody matched it: it was never bet
      else {
        const best = Math.max(...able.map((s) => scores[s]!));
        const share = after(play, play.dealer).filter((s) => able.includes(s) && scores[s] === best);
        const each = Math.floor(pot / share.length);
        share.forEach((s, i) => give(s, each + (i < pot - each * share.length ? 1 : 0)));
      }
      below = level;
    }
  }
  const chips = Object.fromEntries(play.seats.map((s) => [s, play.chips[s]! + (won[s] ?? 0) + (back[s] ?? 0)]));
  const end: HandEnd = {
    hand: play.hand,
    table: play.table,
    bet: bets,
    shown: still.length > 1 ? Object.fromEntries(still.map((s) => [s, play.cards[s]!])) : {},
    wins: Object.entries(won).map(([seat, n]) => ({ seat, chips: n, name: still.length > 1 ? nameOf(scores[seat]!) : null })),
    chips,
  };
  return { ...play, chips, dealt: false, cards: {}, deck: [], table: [], folded: [], bets: {}, put: {}, did: {}, turn: null, last: end, ends: [...play.ends, end] };
}

/** POKER-5: what this seat can do now. `raise` is null when a raise isn't possible. */
export function choices(play: PokerPlay, seat: string): { call: number; raise: { from: number; to: number } | null } {
  const mine = play.bets[seat] ?? 0;
  const chips = play.chips[seat] ?? 0;
  const call = Math.min(chips, Math.max(0, play.toCall - mine));
  const all = mine + chips;
  const others = inHand(play).some((s) => s !== seat && play.chips[s]! > 0);
  // After a raise too small to count, those who had their say can't raise again.
  const can = others && all > play.toCall && !play.acted.includes(seat);
  return { call, raise: can ? { from: Math.min(all, play.toCall + play.least), to: all } : null };
}

function act(play: PokerPlay, seat: string, move: PokerMove): PokerPlay | null {
  const said = (now: PokerPlay, did: string, acted: readonly string[]) => onward({ ...now, moves: play.moves + 1, did: { ...now.did, [seat]: did }, acted }, seat);
  const { call, raise } = choices(play, seat);
  if (move.do === "fold") return said({ ...play, folded: [...play.folded, seat] }, "Fold", play.acted);
  if (move.do === "call") return said(bet(play, seat, call), call === 0 ? "Check" : call === play.chips[seat] ? "All in" : `Call ${call}`, [...play.acted, seat]);
  if (!raise || !Number.isInteger(move.to) || move.to < raise.from || move.to > raise.to) return null;
  const more = move.to - play.toCall;
  const whole = more >= play.least;
  const now = { ...bet(play, seat, move.to - (play.bets[seat] ?? 0)), toCall: move.to, least: whole ? more : play.least };
  return said(now, move.to === raise.to ? "All in" : `${play.toCall === 0 ? "Bet" : "Raise"} ${move.to}`, whole ? [seat] : [...play.acted, seat]);
}

/** POKER-13: how often two cards win against one other hand, by imagining some. It knows only its own cards and the table. */
function chanceOf(cards: readonly Card[], table: readonly Card[], random: () => number): number {
  const known = [...cards, ...table];
  const rest = DECK.filter((c) => !known.some((k) => k.rank === c.rank && k.suit === c.suit));
  let won = 0;
  for (let i = 0; i < P.villager.guesses; i++) {
    // Only as many as are needed, off the top.
    const need = 7 - table.length;
    const draw = [...rest];
    for (let k = 0; k < need; k++) {
      const j = k + Math.floor(random() * (draw.length - k));
      [draw[k], draw[j]] = [draw[j]!, draw[k]!];
    }
    const all = [...table, ...draw.slice(2, need)];
    const [mine, theirs] = [scoreOf([...cards, ...all]), scoreOf([draw[0]!, draw[1]!, ...all])];
    won += mine > theirs ? 1 : mine === theirs ? 0.5 : 0;
  }
  return won / P.villager.guesses;
}
export function villagerMove(play: PokerPlay, seat: string, random: () => number): PokerMove {
  const V = P.villager;
  const { call, raise } = choices(play, seat);
  const others = inHand(play).length - 1;
  const chance = chanceOf(play.cards[seat]!, play.table, random) ** (1 + (others - 1) * 0.35);
  const pot = potOf(play);
  const big = blindsOf(play.hand)[1];
  if (raise && random() < (chance > V.good ? V.raises : V.bluffs)) {
    const to = play.toCall + Math.max(play.least, Math.round(pot * (0.3 + random() * 0.5)));
    return { do: "raise", to: Math.min(raise.to, Math.max(raise.from, to)) };
  }
  if (call === 0) return { do: "call" };
  const asks = call / (pot + call);
  // They call too much, most of all when it's cheap.
  if (chance > asks * V.calls || (call <= big && random() < V.cheap)) return { do: "call" };
  return { do: "fold" };
}

/** How many rounds of cards came after the last bet. */
export const roundsOf = ({ shown, bet: bets, table }: HandEnd): number => (Object.keys(shown).length === 0 ? 0 : bets === 0 ? 3 : table.length - bets);
/** How long a hand's end is up. */
export const endSeconds = (end: HandEnd): number => (Object.keys(end.shown).length ? P.shownSeconds : P.foldedSeconds) + roundsOf(end) * P.dealSeconds;

const CHIPS = Object.entries(POKER_PICTURES.chips).map(([id, picture]) => ({ id, name: id[0]!.toUpperCase() + id.slice(1), picture }));

export const POKER: LiveGame<PokerPlay, PokerMove, never> = {
  id: "poker",
  name: "Poker",
  about: "Texas Hold'em, until one has all the chips",
  icon: menuIcon("poker"),
  players: [2, 3, 4, 5, 6, 7, 8],
  picks: { ask: "Pick your chips", options: CHIPS },
  turnSeconds: P.turnSeconds,
  start: (seats, _picks, random) => ({
    seats,
    chips: Object.fromEntries(seats.map((s) => [s, P.chips])),
    dealer: seats[Math.floor(random() * seats.length) % seats.length]!,
    hand: 0,
    dealt: false,
    cards: {},
    deck: [],
    table: [],
    folded: [],
    bets: {},
    put: {},
    toCall: 0,
    least: 0,
    acted: [],
    moves: 0,
    did: {},
    turn: null,
    last: null,
    ends: [],
  }),
  deal,
  turn: (play) => play.turn,
  move(play, seat, move) {
    const m = move as Partial<PokerMove> | null;
    if (play.turn !== seat || !m || typeof m !== "object" || !["fold", "call", "raise"].includes(String(m.do))) return null;
    return act({ ...play, ends: [] }, seat, m as PokerMove);
  },
  seconds(before, _move, after) {
    if (after.ends.length > 0) return after.ends.reduce((n, e) => n + endSeconds(e), 0);
    return after.table.length > before.table.length ? P.dealSeconds : 0.3;
  },
  // POKER-8.
  pass: (play, seat) => (play.turn === seat ? act({ ...play, ends: [] }, seat, { do: choices(play, seat).call === 0 ? "call" : "fold" })! : play),
  leave(play, seat) {
    if (!play.seats.includes(seat)) return play;
    const poor = { ...play, chips: { ...play.chips, [seat]: 0 } };
    if (!play.dealt || !(seat in play.cards) || play.folded.includes(seat)) return poor;
    const now = { ...poor, folded: [...poor.folded, seat], did: { ...poor.did, [seat]: "Left" } };
    return play.turn === seat || inHand(now).length === 1 || waiting(now).length === 0 ? onward(now, seat) : now;
  },
  villager: (play, seat, _who, random) => ({ move: villagerMove(play, seat, random), shows: [] }),
  // POKER-10. The hand that put the last person out is seen first: only once the next has begun is the rest skipped.
  skip(play, villagers, random) {
    let now = play;
    if (now.moves === 0 || !withChips(now).concat(inHand(now)).every((s) => villagers.has(s))) return now;
    while (now.turn) now = deal(POKER.move(now, now.turn, villagerMove(now, now.turn, random))!, random);
    // Unseen, but for the last.
    return { ...now, ends: now.ends.slice(-1) };
  },
  // POKER-12.
  seenBy: (play, seat) => ({ ...play, deck: [], cards: Object.fromEntries(Object.entries(play.cards).map(([s, c]) => [s, s === seat ? c : null])) }),
};
