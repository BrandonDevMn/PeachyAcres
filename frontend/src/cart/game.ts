import { balance } from "@shared/balance";
import { SKILL } from "../golf/game";
import { CART_PICTURES, menuIcon } from "../icons";
import type { Heard, TogetherGame } from "../rooms/game";
import type { VillagerId } from "../rooms/villagers";
import { backAt, cartOn, isAt, restOf, unpacked } from "./drive";

// Peachy Cart's rules, docs/design/peachy-cart.md: who is where on the grid, who has finished, and when it's over.

const C = balance.cart;

export const FRUITS = ["peach", "blueberry", "lemon", "plum", "cherry", "watermelon", "coconut", "blackberry"] as const;
export type Fruit = (typeof FRUITS)[number];

export interface CartPlay {
  /** The grid, first place first (CART-4). */
  grid: string[];
  /** Each finisher's time, in thousandths of a second. */
  times: Record<string, number>;
  /** How far those got who hadn't finished when it ended. */
  far: Record<string, number>;
  /** By the host's clock: when it began, and when it ends now that somebody has finished. */
  began: number | null;
  ends: number | null;
  over: boolean;
}

export const paceOf = (who: VillagerId): number => C.villagers[SKILL[who]];

export const CART: TogetherGame<CartPlay> = {
  id: "peachy-cart",
  name: "Peachy Cart",
  about: `Race ${C.laps} laps of the orchard, all at once`,
  icon: menuIcon("peachy-cart"),
  players: [2, 3, 4, 5, 6, 7, 8],
  picks: { ask: "Pick your cart", options: FRUITS.map((id) => ({ id, name: id[0]!.toUpperCase() + id.slice(1), picture: CART_PICTURES.faces[id] })) },
  pictures: [...Object.values(CART_PICTURES.carts), CART_PICTURES.tree, CART_PICTURES.sky, CART_PICTURES.grass, CART_PICTURES.dirt],
  start(seats, _picks, random) {
    const left = [...seats];
    const grid: string[] = [];
    while (left.length) grid.push(left.splice(Math.floor(random() * left.length), 1)[0]!);
    return { grid, times: {}, far: {}, began: null, ends: null, over: false };
  },
  leave(play, seat) {
    const { [seat]: _, ...times } = play.times;
    return { ...play, grid: play.grid.filter((s) => s !== seat), times };
  },
  together: {
    sends: C.sends,
    isAt,
    report(play, seat, word, now) {
      const ms = (word as { ms?: unknown } | null)?.ms;
      if (play.over || typeof ms !== "number" || !(ms > 0) || !Number.isFinite(ms) || !play.grid.includes(seat) || play.times[seat] !== undefined) return null;
      return { ...play, times: { ...play.times, [seat]: Math.round(ms) } };
    },
    tick(play, now, heard, villagers) {
      if (play.over) return play;
      if (play.began === null) return { ...play, began: now };
      const people = play.grid.filter((s) => !villagers.has(s));
      const done = people.filter((s) => play.times[s] !== undefined);
      const ends = play.ends ?? (done.length ? now + C.finishSeconds * 1000 : null);
      const late = now >= Math.min(ends ?? Infinity, play.began + (C.countSeconds + C.raceSeconds) * 1000);
      if (done.length < people.length && !late) return ends === play.ends ? play : { ...play, ends };
      return { ...closed(play, heard, villagers), ends, over: true };
    },
    over: (play) => play.over,
  },
};

/** CART-6: villagers on the way get the time they would have had; people get how far they were. */
function closed(play: CartPlay, heard: ReadonlyMap<string, Heard>, villagers: ReadonlyMap<string, VillagerId>): CartPlay {
  const times = { ...play.times };
  const far: Record<string, number> = {};
  play.grid.forEach((seat, place) => {
    if (times[seat] !== undefined) return;
    const last = heard.get(seat)?.at;
    const who = villagers.get(seat);
    if (!who) return void (far[seat] = last ? unpacked(last).far : -Infinity);
    const cart = cartOn(place, seat, paceOf(who));
    if (last) backAt(cart, last);
    if (last) cart.speed = unpacked(last).speed;
    times[seat] = Math.round(restOf(cart, last ? unpacked(last).clock : 0) * 1000);
  });
  // What goes between phones is text, and that has no -Infinity.
  for (const seat of Object.keys(far)) if (!Number.isFinite(far[seat]!)) far[seat] = -1000;
  return { ...play, times, far };
}

export interface Place {
  seat: string;
  /** From 1; the same for equal times (CART-5). */
  place: number;
  ms: number | null;
}
/** Everyone in order: by time, then by how far they are. */
export function placesOf(play: CartPlay, far: (seat: string) => number = (s) => play.far[s] ?? 0): Place[] {
  const order = [...play.grid].sort((a, b) => (play.times[a] ?? Infinity) - (play.times[b] ?? Infinity) || far(b) - far(a) || 0);
  const places: Place[] = [];
  order.forEach((seat, i) => {
    const ms = play.times[seat] ?? null;
    const before = places[i - 1];
    places.push({ seat, ms, place: before && ms !== null && before.ms === ms ? before.place : i + 1 });
  });
  return places;
}
