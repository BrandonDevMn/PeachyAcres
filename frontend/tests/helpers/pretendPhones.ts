import { DEFAULT_AVATAR } from "@shared/avatar";
import { balance } from "@shared/balance";
import type { RoomSeatsResponse } from "@shared/types";
import { vi } from "vitest";
import { type RoomApi, RoomRefusal } from "../../src/rooms/api";
import type { LiveGame } from "../../src/rooms/game";
import type { Connector, Link } from "../../src/rooms/link";
import type { RoomDeps } from "../../src/rooms/room";

// Phones, a network and a server that are only pretend, for docs/design/rooms.md.

export class Network {
  /** Phones that can't be reached now. */
  readonly dead = new Set<string>();
  /** Every connection made, as [friend's end, host's end]. */
  readonly wires: [Link, Link][] = [];
  blocked = false;
  /** ROOM-28: how many quick words get lost, in a hundred. */
  lossy = 0;
  quicks = 0;
  private offers = new Map<string, (link: Link) => void>();
  private n = 0;

  private wire(friend: string, host: string): [Link, Link] {
    const end = (): Link => ({ send: () => {}, quick: () => {}, close: () => {}, onText: () => {}, onClosed: () => {} });
    const [a, b] = [end(), end()];
    let open = true;
    const close = () => {
      if (!open) return;
      open = false;
      void Promise.resolve().then(() => (a.onClosed(), b.onClosed()));
    };
    const carry = (to: Link) => (text: string) => {
      if (open && !this.dead.has(friend) && !this.dead.has(host)) void Promise.resolve().then(() => open && to.onText(text));
    };
    const quick = (to: Link) => (text: string) => {
      if (++this.quicks % 100 >= this.lossy) carry(to)(text);
    };
    Object.assign(a, { send: carry(b), quick: quick(b), close });
    Object.assign(b, { send: carry(a), quick: quick(a), close });
    this.wires.push([a, b]);
    return [a, b];
  }

  phone(name: string): Connector {
    return {
      offer: async () => {
        const offer = `${name}|${++this.n}`;
        return {
          offer,
          finish: () => new Promise<Link>((resolve) => this.offers.set(offer, resolve)),
          cancel: () => {},
        };
      },
      answer: async (offer) => {
        const link = (async () => {
          for (;;) {
            await new Promise((r) => setTimeout(r, 50));
            const open = this.offers.get(offer);
            if (!open || this.blocked || this.dead.has(name) || this.dead.has(offer.split("|")[0]!)) continue;
            const [a, b] = this.wire(offer.split("|")[0]!, name);
            open(a);
            return b;
          }
        })();
        return { answer: `yes ${offer}`, link, cancel: () => {} };
      },
    };
  }
}

/** The server's side of rooms, as backend/src/routes/rooms.ts, for one room. Counts every call. */
export class Server {
  calls: string[] = [];
  open = false;
  hosted: string | null = null;
  seats = new Map<string, { offer: string | null; answer: string | null }>();
  refuse: RoomRefusal | null = null;

  phone(name: string): RoomApi {
    const person = (seat: string) => ({ seat, userName: seat, avatar: DEFAULT_AVATAR, armor: null });
    const view = () => ({ code: "ABC234", seat: name, host: person(this.hosted ?? "") });
    const none = () => new RoomRefusal("no_room", "That room is closed.");
    const say = <T,>(what: string, answer: () => T) => async (): Promise<T> => {
      this.calls.push(`${name} ${what}`);
      if (this.refuse && ["create", "join", "offer"].includes(what)) throw this.refuse;
      return answer();
    };
    const mine = () => {
      const s = this.seats.get(name);
      if (!s) throw none();
      return s;
    };
    return {
      create: say("create", () => ((this.hosted = name), (this.open = true), view())),
      letIn: (open) => say(open ? "open" : "shut", () => { if (!this.hosted) throw none(); this.open = open; return view(); })(),
      leave: say("leave", () => { if (this.hosted === name) { this.hosted = null; this.seats.clear(); } this.seats.delete(name); }),
      join: (_code, offer) => say("join", () => { if (!this.open) throw new RoomRefusal("room_shut", "Shut"); this.seats.set(name, { offer, answer: null }); return view(); })(),
      offerAgain: (offer) => say("offer", () => { Object.assign(mine(), { offer, answer: null }); return view(); })(),
      forgetOffer: say("forget", () => { const s = this.seats.get(name); if (s) Object.assign(s, { offer: null, answer: null }); }),
      answer: say("answer?", () => mine().answer),
      seats: say("seats?", (): RoomSeatsResponse => {
        if (!this.hosted) throw none();
        return { seats: [...this.seats.keys()], waiting: [...this.seats].flatMap(([seat, s]) => (s.offer && !s.answer ? [{ ...person(seat), offer: s.offer }] : [])) };
      }),
      reply: (seat, answer) => say("reply", () => { const s = this.seats.get(seat); if (s) s.answer = answer; })(),
      kick: (seat) => say("kick", () => void this.seats.delete(seat))(),
    };
  }
}

/** A tiny game, to show a room needs to know none (ROOM-22): each says a number in turn, three times round. */
export interface CountPlay {
  order: string[];
  at: number;
  said: number[];
}
export const COUNT: LiveGame<CountPlay, { n: number }, string> = {
  id: "count",
  name: "Count",
  about: "",
  icon: "",
  players: [2, 3, 4, 5, 6, 7, 8],
  picks: { ask: "Pick a color", options: ["a", "b", "c", "d", "e", "f", "g", "h"].map((id) => ({ id, name: id, picture: "" })) },
  turnSeconds: 10,
  start: (seats) => ({ order: [...seats], at: 0, said: [] }),
  turn: (p) => (p.at >= p.order.length * 3 ? null : p.order[p.at % p.order.length]!),
  move: (p, seat, move) => {
    const n = (move as { n?: unknown }).n;
    return COUNT.turn(p) === seat && typeof n === "number" ? { ...p, at: p.at + 1, said: [...p.said, n] } : null;
  },
  seconds: (_before, move) => (move ? 2 : 0),
  pass: (p) => ({ ...p, at: p.at + 1, said: [...p.said, 0] }),
  leave: (p, seat) => ({ ...p, order: p.order.filter((s) => s !== seat), at: 0 }),
  villager: () => ({ move: { n: 7 }, shows: ["hm", "aha"] }),
  skip: (p) => p,
};

export const person = (userName: string) => ({ userName, avatar: DEFAULT_AVATAR, armor: null });
export const depsFor = (name: string, server: Server, network: Network): RoomDeps => ({ api: server.phone(name), connector: network.phone(name), games: { count: COUNT }, random: () => 0 });
export const seconds = (n: number) => vi.advanceTimersByTimeAsync(n * 1000);
export const ROOMS = balance.rooms;
