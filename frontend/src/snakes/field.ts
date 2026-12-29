import { CROPS } from "@shared/crops";
import { balance } from "@shared/balance";
import type { At } from "../rooms/game";
import { Body, type Point, radiusOf } from "./body";

// The field as every phone knows it, docs/design/garden-snakes.md: snakes, crops and what happened. The host's phone (`world.ts`) decides
// what happens and says it as `News`; every phone, the host's too, changes its field only by applying that.

const S = balance.snakes;
/** SNAKE-9: every crop of the farm's. */
export const KINDS = CROPS.map((c) => c.id);

export interface Crop extends Point {
  id: number;
  kind: number;
}
export type How = "snake" | "edge" | "gone";
export interface Snake {
  seat: string;
  /** Counts its starts, so nobody takes where it was before a crash for where it is. */
  life: number;
  alive: boolean;
  body: Body;
  len: number;
  /** How many crashed into it, this time. */
  hits: number;
  /** SNAKE-15: seconds left. */
  safe: number;
  /** How far along its way it's shown: a little behind what was last heard, so it glides. */
  shown: number;
  crash: { how: How; by: string | null } | null;
  /** Seconds since it crashed. */
  since: number;
}
/** What changed. Numbers only where it's sent often. */
export interface News {
  /** Counts them, so a phone knows when it missed one. */
  n?: number;
  /** Everything there is: forget the rest. */
  all?: true;
  /** For `all`: seat, length, hits, safe, alive, body. */
  snakes?: [string, number, number, number, boolean, At][];
  /** New ones: id, x, y, kind. */
  crops?: [number, number, number, number][];
  eaten?: number[];
  lens?: [string, number][];
  /** Seat, life, x, y, direction. */
  born?: [string, number, number, number, number][];
  crashed?: [string, How, string | null][];
  /** SNAKE-23: seconds until it goes on; -1 while it waits for friends to be back. */
  hold?: number;
}

export class Field {
  readonly snakes = new Map<string, Snake>();
  readonly crops = new Map<number, Crop>();
  hold = 0;

  /** `mine` moves on this phone, so nobody tells it where it is. */
  apply(news: News, mine: string | null = null): void {
    if (news.all) {
      this.crops.clear();
      const kept = mine ? this.snakes.get(mine) : undefined;
      this.snakes.clear();
      for (const [seat, len, hits, safe, alive, at] of news.snakes ?? []) {
        const same = kept && seat === mine && kept.life === at[0];
        const body = same && kept.alive && alive ? kept.body : Body.from(at);
        this.snakes.set(seat, { seat, life: at[0]!, alive, body, len, hits, safe, shown: body.along, crash: alive ? null : ((same && kept.crash) || { how: "gone", by: null }), since: 9 });
      }
    }
    for (const [id, x, y, kind] of news.crops ?? []) this.crops.set(id, { id, x, y, kind });
    for (const id of news.eaten ?? []) this.crops.delete(id);
    for (const [seat, len] of news.lens ?? []) {
      const s = this.snakes.get(seat);
      if (s?.alive) s.len = len;
    }
    for (const [seat, how, by] of news.crashed ?? []) {
      const s = this.snakes.get(seat);
      if (!s?.alive) continue;
      Object.assign(s, { alive: false, crash: { how, by }, since: 0 });
      const other = by && this.snakes.get(by);
      if (other) other.hits++;
    }
    for (const [seat, life, x, y, angle] of news.born ?? []) {
      const body = new Body(x, y, angle, S.startLength);
      this.snakes.set(seat, { seat, life, alive: true, body, len: S.startLength, hits: 0, safe: S.safeSeconds, shown: body.along, crash: null, since: 0 });
    }
    if (news.hold !== undefined) this.hold = news.hold;
  }

  /** Time goes on. `direct` are the snakes this phone moves itself: they're shown where they are. */
  tick(seconds: number, direct: (seat: string) => boolean): void {
    if (this.hold > 0) this.hold = Math.max(0, this.hold - seconds);
    for (const s of this.snakes.values()) {
      s.since += seconds;
      const { along } = s.body;
      const behind = along - s.shown;
      if (direct(s.seat) || behind > 200) s.shown = along;
      else s.shown = Math.min(along, s.shown + Math.max(0, seconds * S.speed * (s.body.fast ? S.boost : 1) * (1 + (behind - 12) / 30)));
      if (this.hold === 0) s.safe = Math.max(0, s.safe - seconds);
    }
  }

  get alive(): Snake[] {
    return [...this.snakes.values()].filter((s) => s.alive);
  }
  /** SNAKE-4: longest first; whoever was longer first when equal. */
  get order(): Snake[] {
    return this.alive.sort((a, b) => b.len - a.len);
  }
  /** What everyone's length is, or was when they crashed. */
  get lengths(): Record<string, number> {
    return Object.fromEntries([...this.snakes].map(([seat, s]) => [seat, s.len]));
  }
}

/** Every crop a snake's head touches. */
export function touched(field: Field, s: Snake, each: (crop: Crop) => void): void {
  const near = radiusOf(s.len) + S.cropReach;
  for (const crop of field.crops.values()) if (Math.abs(crop.x - s.body.x) < near && Math.hypot(crop.x - s.body.x, crop.y - s.body.y) < near) each(crop);
}
