import { balance } from "@shared/balance";
import type { At, Heard } from "../rooms/game";
import { type Body, type Cart, STEP, backAt, bump, cartOn, drive, finished, look, packed, unpacked, type Wheel } from "./drive";
import type { CartPlay } from "./game";

// One phone's part of a race, docs/design/peachy-cart.md: its own player's cart, the villagers' on the host's, and the others as they're heard.

const C = balance.cart;
/** A phone that was away longer than this doesn't drive that time after all: its cart stood still (ROOM-29). */
const GAP = 0.5;
/** Nobody is guessed further than this past where they were last heard. */
const GUESS = 0.6;

/** A cart another phone drives. */
export interface Other extends Body {
  seat: string;
  wheel: number;
  far: number;
}

export class Race {
  /** Driven here: the player's first. */
  readonly mine: Cart[];
  readonly others: Other[];
  /** Seconds since Go; below zero until then. */
  clock = -C.countSeconds;
  /** The player's time, once they have one. */
  time: number | null = null;
  /** The villagers' times, on the host's phone. */
  readonly times = new Map<string, number>();
  private heardWhen = new Map<string, number>();

  constructor(play: CartPlay, me: string, villagers: ReadonlyMap<string, number>, private readonly since: number, heard: ReadonlyMap<string, Heard>, now: number) {
    const cart = (seat: string, pace: number) => {
      const c = cartOn(play.grid.indexOf(seat), seat, pace);
      const last = heard.get(seat);
      if (last) backAt(c, last.at);
      return c;
    };
    const drivers = play.grid.filter((s) => s === me || villagers.has(s));
    this.mine = [...drivers.filter((s) => s === me), ...drivers.filter((s) => s !== me)].map((s) => cart(s, s === me ? 1 : villagers.get(s)!));
    this.others = play.grid.filter((s) => !drivers.includes(s)).map((s) => cart(s, 1));
    // Back in the middle of it: the clock has run on.
    this.clock = Math.max(this.clock, this.clockAt(now));
    if (play.times[me] !== undefined) this.time = play.times[me]! / 1000;
    for (const c of this.mine) if (play.times[c.seat] !== undefined) this.times.set(c.seat, play.times[c.seat]! / 1000);
  }

  private clockAt = (now: number) => (now - this.since) / 1000 - C.countSeconds;

  /** Drives on to now. */
  advance(now: number, wheel: Wheel, heard: ReadonlyMap<string, Heard>, playing: (seat: string) => boolean): void {
    this.leave(playing);
    const until = this.clockAt(now);
    if (until - this.clock > GAP && until > 0) {
      for (const c of this.mine) Object.assign(c, { speed: 0, pushX: 0, pushY: 0 });
      this.clock = until - STEP;
    }
    if (until <= 0) {
      this.clock = until;
      return;
    }
    this.clock = Math.max(0, this.clock);
    while (this.clock + STEP <= until) {
      this.clock += STEP;
      this.mine.forEach((c, i) => {
        drive(c, i === 0 && this.time === null ? wheel : look(c, this.clock, this.everyone));
        if (!finished(c)) return;
        if (i === 0) this.time ??= this.clock;
        else if (!this.times.has(c.seat)) this.times.set(c.seat, this.clock);
      });
      this.follow(now, heard);
      this.mine.forEach((a, i) => {
        for (const b of this.mine.slice(i + 1)) bump(a, b);
        for (const b of this.others) bump(a, b, true, false);
      });
    }
  }

  /** The others go on from where they were last heard, and are drawn there little by little, so nobody jumps (CART-19). */
  private follow(now: number, heard: ReadonlyMap<string, Heard>): void {
    for (const o of this.others) {
      const last = heard.get(o.seat);
      if (!last) continue;
      const at = unpacked(last.at);
      const ago = Math.min(GUESS, Math.max(0, now - last.when) / 1000);
      const turn = at.wheel * C.steer * Math.min(1, at.speed / 38) * ago;
      const x = at.x + Math.cos(at.heading + turn / 2) * at.speed * ago;
      const y = at.y + Math.sin(at.heading + turn / 2) * at.speed * ago;
      const share = Math.hypot(x - o.x, y - o.y) > 80 || !this.heardWhen.has(o.seat) ? 1 : 10 * STEP;
      const heading = at.heading + turn;
      // Its own speed carries it; what's left over is made up gently.
      o.x += Math.cos(o.heading) * o.speed * STEP * (share === 1 ? 0 : 1);
      o.y += Math.sin(o.heading) * o.speed * STEP * (share === 1 ? 0 : 1);
      o.x += (x - o.x) * share;
      o.y += (y - o.y) * share;
      o.heading += Math.atan2(Math.sin(heading - o.heading), Math.cos(heading - o.heading)) * share;
      o.speed = now - last.when > GUESS * 1000 ? 0 : at.speed;
      o.wheel = at.wheel;
      o.far = at.far;
      this.heardWhen.set(o.seat, last.when);
    }
  }

  private leave(playing: (seat: string) => boolean): void {
    for (const list of [this.mine, this.others] as { seat: string }[][]) for (let i = list.length - 1; i >= 0; i--) if (!playing(list[i]!.seat)) list.splice(i, 1);
  }

  get everyone(): (Cart | Other)[] {
    return [...this.mine, ...this.others];
  }
  /** What the room tells the others. */
  here(): Record<string, At> {
    return Object.fromEntries(this.mine.map((c) => [c.seat, packed(c, Math.max(0, this.clock))]));
  }
}
