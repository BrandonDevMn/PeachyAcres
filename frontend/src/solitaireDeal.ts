import { type CardNo, type Move, type Table, deal, isWon, play, rankOf, shuffled, suitOf } from "./solitaire";

// Finding a shuffle that can be won, docs/design/casino.md CASINO-16: a search for one way to win. It
// doesn't need every way, or to be sure a shuffle can't be won: one it gives up on is thrown away.
//
// The deck turns one card at a time without limit, so any card left in it can be reached whenever it's
// wanted. The search treats the deck as a hand of cards; `asMoves` turns its answer into real moves.

interface Spot {
  /** How many of each suit are on the piles. */
  piles: number[];
  down: CardNo[][];
  up: CardNo[][];
  hand: CardNo[];
}

/** One step of an answer: a card (with those on it) from a column, or from the hand (-1), to a column or the piles (-1). */
interface Leap {
  from: number;
  count: number;
  card: CardNo;
  to: number;
}

/** Shuffles the search gives up on after this many positions. */
export const SEARCH_LIMIT = 3000;

const red = (c: CardNo) => suitOf(c) % 2;
const fits = (card: CardNo, on: CardNo | undefined) => (on === undefined ? rankOf(card) === 12 : rankOf(on) === rankOf(card) + 1 && red(on) !== red(card));

/** Going up now can't be missed later: no card that could still need it as a place is left. */
function safeUp(s: Spot, c: CardNo): boolean {
  const others = [0, 1, 2, 3].filter((suit) => suit % 2 !== red(c)).map((suit) => s.piles[suit]!);
  return rankOf(c) <= Math.min(...others) + 1;
}

/** The leaps worth trying, best first. */
function leaps(s: Spot): Leap[] {
  const goesUp = (c: CardNo) => s.piles[suitOf(c)] === rankOf(c);
  const out: { leap: Leap; worth: number }[] = [];
  for (let from = 0; from < 7; from++) {
    const top = s.up[from]!.at(-1);
    if (top === undefined || !goesUp(top)) continue;
    const leap = { from, count: 1, card: top, to: -1 };
    if (safeUp(s, top)) return [leap];
    out.push({ leap, worth: s.up[from]!.length === 1 && s.down[from]!.length ? 90 + s.down[from]!.length : 40 });
  }
  for (const card of s.hand) {
    if (!goesUp(card)) continue;
    const leap = { from: -1, count: 1, card, to: -1 };
    if (safeUp(s, card)) return [leap];
    out.push({ leap, worth: 45 });
  }
  const empty = s.up.findIndex((u) => !u.length);
  for (let to = 0; to < 7; to++) {
    if (!s.up[to]!.length && to !== empty) continue; // one empty column is as good as another
    const on = s.up[to]!.at(-1);
    for (let from = 0; from < 7; from++) {
      const up = s.up[from]!;
      if (from === to || !up.length) continue;
      for (let i = 0; i < up.length; i++) {
        if (!fits(up[i]!, on)) continue;
        const leap = { from, count: up.length - i, card: up[i]!, to };
        // A whole run: worth it to turn a card over, or to empty a column. Part of one: only to free the card above for its pile.
        if (i === 0 ? s.down[from]!.length : goesUp(up[i - 1]!)) out.push({ leap, worth: i === 0 ? 80 + s.down[from]!.length : 30 });
        else if (i === 0 && on !== undefined) out.push({ leap, worth: 35 });
      }
    }
    for (const card of s.hand) if (fits(card, on)) out.push({ leap: { from: -1, count: 1, card, to }, worth: rankOf(card) === 12 ? 60 : 10 + rankOf(card) });
  }
  return out.sort((a, b) => b.worth - a.worth).map((o) => o.leap);
}

function after(s: Spot, { from, count, card, to }: Leap): Spot {
  const piles = s.piles.slice();
  const down = s.down.slice();
  const up = s.up.slice();
  let hand = s.hand;
  let cards = [card];
  if (from < 0) hand = hand.filter((c) => c !== card);
  else {
    cards = up[from]!.slice(-count);
    up[from] = up[from]!.slice(0, -count);
    if (!up[from]!.length && down[from]!.length) {
      up[from] = down[from]!.slice(-1);
      down[from] = down[from]!.slice(0, -1);
    }
  }
  if (to < 0) piles[suitOf(card)]!++;
  else up[to] = up[to]!.concat(cards);
  return { piles, down, up, hand };
}

/** The same position whichever order the columns are in. */
const nameOf = (s: Spot) => s.up.map((u, i) => `${s.down[i]!.length ? s.down[i]!.at(-1) : ""}:${u.join()}`).sort().join("|") + `/${s.piles.join()}/${s.hand.length}`;

/** The deck's cards in the order they come up, the drawn one first: a way to win then turns the deck less, and a hint never skips a card that's in front of the player. */
const soonest = (t: Table): CardNo[] => [...t.waste.slice(-1), ...[...t.stock].reverse(), ...t.waste.slice(0, -1)];

/** Looks for a way to win from a table, pausing (`yield`) after each position; returns its leaps, or null. */
export function* searchFrom(t: Table, limit = SEARCH_LIMIT): Generator<void, Leap[] | null> {
  const start: Spot = { piles: [...t.piles], down: t.columns.map((c) => [...c.down]), up: t.columns.map((c) => [...c.up]), hand: soonest(t) };
  const seen = new Set([nameOf(start)]);
  const path: Leap[] = [];
  const stack = [{ s: start, left: leaps(start) }];
  for (let looked = 0; stack.length && looked < limit; ) {
    const here = stack.at(-1)!;
    if (here.s.piles.every((n) => n === 13)) return path;
    const leap = here.left.shift();
    if (!leap) {
      stack.pop();
      path.pop();
      continue;
    }
    const s = after(here.s, leap);
    const name = nameOf(s);
    if (seen.has(name)) continue;
    seen.add(name);
    looked++;
    path.push(leap);
    stack.push({ s, left: leaps(s) });
    yield;
  }
  return null;
}

/** The same from the start of a deal. */
export const search = (deck: readonly CardNo[], limit = SEARCH_LIMIT) => searchFrom(deal(deck), limit);

/** An answer as real moves on the real table, or null if the rules refuse any of it. */
export function movesFrom(table: Table, answer: readonly Leap[]): Move[] | null {
  let t = table;
  const moves: Move[] = [];
  const make = (m: Move) => {
    const next = play(t, m);
    if (!next) return false;
    t = next;
    moves.push(m);
    return true;
  };
  for (const { from, count, card, to } of answer) {
    if (from < 0) for (let turns = 0; t.waste.at(-1) !== card; turns++) if (turns > 60 || !make("draw")) return null;
    if (!make({ from: from < 0 ? { at: "waste" } : { at: "column", column: from, count }, to: to < 0 ? { at: "piles" } : { at: "column", column: to } })) return null;
  }
  return isWon(t) ? moves : null;
}

export const asMoves = (deck: readonly CardNo[], answer: readonly Leap[]) => movesFrom(deal(deck), answer);

/** Shuffles until it has one with a way to win. Pauses after each position it looks at. */
export function* winnableDeck(below: (n: number) => number): Generator<void, CardNo[]> {
  for (;;) {
    const deck = shuffled(below);
    const answer = yield* search(deck);
    if (answer && asMoves(deck, answer)) return deck;
  }
}

/** How long the search works before letting the screen draw, in milliseconds. */
const SLICE_MS = 8;

/** Runs a search a little at a time so the page stays smooth; null once `stopped`. */
async function gently<T>(looking: Generator<void, T>, stopped: () => boolean): Promise<T | null> {
  while (!stopped()) {
    const until = performance.now() + SLICE_MS;
    while (performance.now() < until) {
      const found = looking.next();
      if (found.done) return found.value;
    }
    await new Promise((r) => window.setTimeout(r, 0));
  }
  return null;
}

/** CASINO-16: a winnable shuffle; null once `stopped`. */
export const findDeck = (below: (n: number) => number, stopped: () => boolean) => gently(winnableDeck(below), stopped);

/** A hint looks at more positions than a deal: there's no other table to try instead. */
export const HINT_LIMIT = 20_000;

/** CASINO-19: moves that win from here, or null when none are found (or once `stopped`). */
export async function findWay(t: Table, stopped: () => boolean): Promise<Move[] | null> {
  const answer = await gently(searchFrom(t, HINT_LIMIT), stopped);
  return answer && movesFrom(t, answer);
}
