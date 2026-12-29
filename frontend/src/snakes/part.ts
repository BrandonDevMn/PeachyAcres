import { balance } from "@shared/balance";
import type { At, Heard } from "../rooms/game";
import { STEP } from "./body";
import { Field, type News, type Snake, touched } from "./field";
import type { Hand } from "./think";
import type { World } from "./world";

// One phone's part of Garden Snakes, docs/design/garden-snakes.md: its own snake, the field, and the others as they're heard. On the
// host's phone the field is the world's, which moves everything.

const S = balance.snakes;
/** A crop this phone's snake touched is hidden that long, until the host says it's gone (SNAKE-10). */
const BITTEN = 0.8;
const ASK_SECONDS = 1;

/** What phones say to each other that isn't where a snake is. */
export type Word = { news: News } | { beat: true } | { again: true } | { whole: true };

export class Part {
  readonly field: Field;
  /** Seconds of play since the host's phone was heard, on a friend's. */
  silent = 0;
  /** A friend's phone knows nothing until the host has told it everything. */
  ready: boolean;
  private n = 0;
  private late = 0;
  private asked = ASK_SECONDS;
  private readonly bitten = new Map<number, number>();

  constructor(readonly me: string, readonly world: World | null) {
    this.field = world?.field ?? new Field();
    this.ready = world !== null;
  }

  get mine(): Snake | null {
    return this.field.snakes.get(this.me) ?? null;
  }
  /** SNAKE-23: nothing moves. */
  get stopped(): boolean {
    return this.field.hold !== 0 || this.silent > S.goneSeconds;
  }

  /** The host's words, on a friend's phone. */
  hear(word: Word): void {
    if (this.world) return;
    this.silent = 0;
    if (!("news" in word)) return;
    const { news } = word;
    if (!news.all && (!this.ready || news.n !== this.n + 1)) {
      // Missed one: everything, please.
      this.ready = false;
      return;
    }
    if (news.all) this.ready = true;
    this.n = news.n ?? 0;
    this.field.apply(news, this.me);
  }
  /** Whether it's time to ask for everything. */
  asks(seconds: number): boolean {
    if (this.ready) return false;
    if ((this.asked += seconds) < ASK_SECONDS) return false;
    this.asked = 0;
    return true;
  }

  advance(seconds: number, hand: Hand, heard: ReadonlyMap<string, Heard>): void {
    if (this.world) return this.world.advance(seconds, hand, heard);
    this.silent += seconds;
    for (const [id, left] of this.bitten) left > seconds ? this.bitten.set(id, left - seconds) : this.bitten.delete(id);
    for (const s of this.field.snakes.values()) {
      const last = heard.get(s.seat);
      if (s.alive && s.seat !== this.me && last && last.at[0] === s.life) s.body.take(last.at);
      if (s.alive) s.body.trim(s.len);
    }
    this.field.tick(seconds, (seat) => seat === this.me);
    const { mine } = this;
    if (this.stopped || !mine?.alive) return void (this.late = 0);
    this.late += seconds;
    while (this.late >= STEP) {
      this.late -= STEP;
      mine.body.step(hand.want, hand.fast && mine.len > S.startLength);
    }
    touched(this.field, mine, (c) => this.bitten.has(c.id) || this.bitten.set(c.id, BITTEN));
  }

  /** Eaten as far as this phone knows. */
  isBitten(id: number): boolean {
    return this.bitten.has(id);
  }

  /** What the room tells the others. */
  here(villagers: Iterable<string>): Record<string, At> {
    const out: Record<string, At> = {};
    for (const seat of this.world ? [this.me, ...villagers] : [this.me]) {
      const s = this.field.snakes.get(seat);
      if (s) out[seat] = s.body.packed(s.life);
    }
    return out;
  }
}
