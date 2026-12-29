import { balance } from "@shared/balance";
import type { Heard } from "../rooms/game";
import type { VillagerId } from "../rooms/villagers";
import { DOT, type Point, STEP, radiusOf, reachOf } from "./body";
import { Field, type How, KINDS, type News, type Snake, touched } from "./field";
import { type Hand, LOOK_SECONDS, Mind } from "./think";

// The host's phone's part of Garden Snakes, docs/design/garden-snakes.md: it moves the villagers, says where crops are, who ate them, how
// long everyone is and who crashed (SNAKE-10, SNAKE-12). Everything it decides goes through `say`, for the others and for its own field.

const S = balance.snakes;
/** However many snakes crash, no phone has to draw more crops than this. */
const MOST_CROPS = 500;
/** A new snake goes straight on for `safeSeconds` without meeting the edge. */
const MARGIN = S.speed * S.safeSeconds + 60;
/** Crops grow at least so far from the hedge. */
const HEDGE = 40;
/** What of two snakes' widths has to meet: a little less than all, so nobody crashes into what looks like a gap. */
const HEADS = 0.8;
const HEAD = 0.65;
const SIDE = 0.85;

const place = (n: number) => Math.round(n * 10) / 10;

export class World {
  readonly field = new Field();
  private out: News = {};
  private changed = false;
  private n = 0;
  private lives = 0;
  private cropIds = 0;
  private late = 0;
  /** Lengths to the fraction, for boosting (SNAKE-6). */
  private readonly exact = new Map<string, number>();
  private readonly minds = new Map<string, { mind: Mind; hand: Hand; wait: number }>();
  private readonly friends = new Map<string, { when: number; silent: number }>();
  /** SNAKE-23: friends not heard from since the host's phone is back. */
  private missing: Set<string> | null = null;
  private waited = 0;

  constructor(private readonly me: string, private readonly random: () => number = Math.random, saved?: News) {
    if (!saved) return;
    this.field.apply(saved);
    this.n = saved.n ?? 0;
    this.lives = Math.max(0, ...[...this.field.snakes.values()].map((s) => s.life));
    this.cropIds = Math.max(0, ...this.field.crops.keys());
    for (const s of this.field.snakes.values()) this.exact.set(s.seat, s.len);
  }

  private say(news: News): void {
    this.field.apply(news);
    this.changed = true;
    for (const [key, value] of Object.entries(news) as [keyof News, unknown][]) {
      const was = this.out[key];
      (this.out as Record<string, unknown>)[key] = Array.isArray(was) ? [...was, ...(value as unknown[])] : value;
    }
  }
  /** What happened since it was last asked, for the others; null for nothing. */
  news(): News | null {
    if (!this.changed) return null;
    const { out } = this;
    if (out.lens) out.lens = [...new Map(out.lens)]; // only the last of each
    Object.assign(this, { out: {}, changed: false });
    return { n: ++this.n, ...out };
  }
  /** Everything, for a phone that just came, or for this one's next start. Said after `news()`, so nothing comes twice. */
  whole(): News {
    return {
      n: this.n,
      all: true,
      snakes: [...this.field.snakes.values()].map((s) => [s.seat, s.len, s.hits, s.safe, s.alive, s.body.packed(s.life, s.alive ? Infinity : 2)]),
      crops: [...this.field.crops.values()].map((c) => [c.id, c.x, c.y, c.kind]),
      hold: this.field.hold,
    };
  }

  /** SNAKE-15, SNAKE-16: in, or in again, where there's most room. */
  start(seat: string): void {
    if (this.field.snakes.get(seat)?.alive) return;
    let best = { x: 0, y: 0, free: -1 };
    const others = this.field.alive.flatMap((s) => [s.body as Point, ...s.body.dots.filter((_, i) => i % 5 === 0)]);
    for (let i = 0; i < 24; i++) {
      const [x, y] = [this.random(), this.random()].map((r) => place(MARGIN + r * (S.field - 2 * MARGIN))) as [number, number];
      const free = Math.min(S.field, ...others.map((o) => Math.hypot(o.x - x, o.y - y)));
      if (free > best.free) best = { x, y, free };
    }
    this.exact.set(seat, S.startLength);
    this.friends.delete(seat);
    this.say({ born: [[seat, ++this.lives, best.x, best.y, place((this.random() * 2 - 1) * Math.PI)]] });
  }

  /** SNAKE-23: this phone was gone. It waits for the friends to be back, and counts. */
  back(heard: ReadonlyMap<string, Heard>): void {
    for (const [seat, f] of this.friends) f.when = heard.get(seat)?.when ?? 0;
    this.missing = new Set(this.friends.keys());
    this.waited = 0;
    this.say({ hold: -1 });
  }

  /** Who's in the room now: nobody else has a snake. Villagers who aren't on the field yet come. */
  room(playing: readonly string[], villagers: ReadonlyMap<string, VillagerId>): void {
    for (const s of this.field.alive) if (!playing.includes(s.seat)) this.crash(s, "gone", null);
    for (const seat of this.field.snakes.keys()) if (!playing.includes(seat) && !this.field.snakes.get(seat)!.alive) this.field.snakes.delete(seat);
    for (const seat of this.minds.keys()) if (!playing.includes(seat)) this.minds.delete(seat);
    for (const [seat, who] of villagers) if (playing.includes(seat) && !this.minds.has(seat)) this.minds.set(seat, { mind: new Mind(who, this.random), hand: { want: null, fast: false }, wait: this.random() * LOOK_SECONDS });
    for (const seat of playing) if (seat !== this.me && !villagers.has(seat) && this.field.snakes.get(seat)?.alive && !this.friends.has(seat)) this.friends.set(seat, { when: 0, silent: 0 });
  }

  advance(seconds: number, hand: Hand, heard: ReadonlyMap<string, Heard>): void {
    if (this.missing) {
      this.waited += seconds;
      for (const seat of this.missing) if ((heard.get(seat)?.when ?? 0) > (this.friends.get(seat)?.when ?? 0) || !this.field.snakes.get(seat)?.alive) this.missing.delete(seat);
      if (this.missing.size && this.waited < balance.rooms.connectSeconds) return;
      this.missing = null;
      for (const f of this.friends.values()) f.silent = 0;
      this.say({ hold: S.countSeconds });
    }
    this.field.tick(seconds, (seat) => seat === this.me || this.minds.has(seat));
    if (this.field.hold !== 0) return;
    this.listen(seconds, heard);
    this.late += seconds;
    while (this.late >= STEP) {
      this.late -= STEP;
      this.step(hand);
    }
    for (const s of this.field.alive) s.body.trim(s.len);
  }

  /** The friends' snakes, from their phones; and SNAKE-17, the ones nobody hears. */
  private listen(seconds: number, heard: ReadonlyMap<string, Heard>): void {
    for (const [seat, f] of this.friends) {
      const s = this.field.snakes.get(seat);
      if (!s?.alive) {
        this.friends.delete(seat);
        continue;
      }
      const last = heard.get(seat);
      if (!last || last.when <= f.when) {
        if ((f.silent += seconds) > S.goneSeconds) this.crash(s, "gone", null);
        continue;
      }
      Object.assign(f, { when: last.when, silent: 0 });
      if (last.at[0] !== s.life) continue;
      const fresh = s.body.take(last.at);
      // Every place it was since: a message that got lost doesn't take a snake through another.
      if (fresh !== null) this.judge([s], fresh);
    }
  }

  private step(hand: Hand): void {
    const mine: Snake[] = [];
    for (const s of this.field.alive) {
      const m = this.minds.get(s.seat);
      if (s.seat !== this.me && !m) continue;
      if (m && (m.wait -= STEP) <= 0) Object.assign(m, { wait: LOOK_SECONDS, hand: m.mind.look(this.field, s) });
      const { want, fast } = m ? m.hand : hand;
      s.body.step(want, fast && s.len > S.startLength);
      mine.push(s);
    }
    this.judge(mine, 0);
    for (const s of this.field.alive) {
      if (s.body.fast) this.burn(s);
      this.eat(s);
    }
    while (this.field.crops.size < S.crops) this.drop([{ x: HEDGE + this.random() * (S.field - 2 * HEDGE), y: HEDGE + this.random() * (S.field - 2 * HEDGE) }]);
    // SNAKE-14: villagers come back by themselves, and those who just came start.
    for (const seat of this.minds.keys()) {
      const s = this.field.snakes.get(seat);
      if (!s || (!s.alive && s.since >= S.villagerWait)) this.start(seat);
    }
  }

  /** SNAKE-11: which of these crash, with the last `fresh` dots looked at too. All are looked at before any is gone. */
  private judge(which: readonly Snake[], fresh: number): void {
    const out = new Map<Snake, { how: How; by: string | null }>();
    const all = this.field.alive;
    for (const s of which) {
      if (s.safe > 0) continue;
      const r = radiusOf(s.len);
      const spots: Point[] = [s.body, ...(fresh ? s.body.dots.slice(-Math.min(fresh, 40)) : [])];
      if (spots.some(({ x, y }) => Math.min(x, y) < r * HEAD || Math.max(x, y) > S.field - r * HEAD)) {
        out.set(s, { how: "edge", by: null });
        continue;
      }
      for (const o of all) {
        if (o === s || o.safe > 0) continue;
        const ro = radiusOf(o.len);
        if (Math.hypot(o.body.x - s.body.x, o.body.y - s.body.y) < (r + ro) * HEADS) {
          out.set(s, { how: "snake", by: o.seat });
          if (!out.has(o)) out.set(o, { how: "snake", by: s.seat });
          break;
        }
        const near = r * HEAD + ro * SIDE;
        const { dots } = o.body;
        const stop = Math.max(0, dots.length - Math.floor(reachOf(o.len) / DOT));
        let hit = false;
        for (let i = dots.length - 1; i >= stop && !hit; i--) for (const p of spots) if (Math.abs(dots[i]!.x - p.x) < near && Math.hypot(dots[i]!.x - p.x, dots[i]!.y - p.y) < near) hit = true;
        if (hit) {
          out.set(s, { how: "snake", by: o.seat });
          break;
        }
      }
    }
    for (const [s, { how, by }] of out) this.crash(s, how, by);
  }

  /** SNAKE-13. */
  private crash(s: Snake, how: How, by: string | null): void {
    if (!s.alive) return;
    this.say({ crashed: [[s.seat, how, by]] });
    const n = Math.min(Math.round(s.len * S.dropped), MOST_CROPS - this.field.crops.size);
    const r = radiusOf(s.len);
    const { along } = s.body;
    this.drop(Array.from({ length: Math.max(0, n) }, (_, i) => {
      const p = s.body.at(along - ((i + 0.5) / n) * reachOf(s.len));
      return { x: p.x + (this.random() * 2 - 1) * r, y: p.y + (this.random() * 2 - 1) * r };
    }));
  }

  /** SNAKE-6. */
  private burn(s: Snake): void {
    const was = this.exact.get(s.seat) ?? s.len;
    const len = Math.max(S.startLength, was - S.boostCost * STEP);
    this.exact.set(s.seat, len);
    if (Math.ceil(len) >= Math.ceil(was)) return;
    this.say({ lens: [[s.seat, Math.ceil(len)]] });
    if (this.field.crops.size < MOST_CROPS) this.drop([s.body.at(s.body.along - reachOf(s.len) - DOT)]);
  }

  private eat(s: Snake): void {
    const eaten: number[] = [];
    touched(this.field, s, (c) => eaten.push(c.id));
    if (!eaten.length) return;
    const len = (this.exact.get(s.seat) ?? s.len) + eaten.length;
    this.exact.set(s.seat, len);
    this.say({ eaten, lens: [[s.seat, Math.ceil(len)]] });
  }

  private drop(where: readonly Point[]): void {
    if (!where.length) return;
    const inside = (n: number) => place(Math.max(16, Math.min(S.field - 16, n)));
    this.say({ crops: where.map(({ x, y }) => [++this.cropIds, inside(x), inside(y), Math.floor(this.random() * KINDS.length)]) });
  }
}
