import { balance } from "@shared/balance";
import type { At, Heard } from "../rooms/game";
import type { Skill } from "./game";
import { START } from "./level";
import { type Look, type Pad, type Runner, STEP, finished, lookOf, packed, run, runnerAt, unpacked } from "./run";
import { Mind } from "./think";

// One phone's part of a race, docs/design/peachy-dash.md: its own player, the villagers on the host's, and the others as they're heard.
// Nobody touches anybody (DASH-2), so none of them needs to know of another.

const W = balance.dash;
/** A phone that was away longer than this doesn't run that time after all (ROOM-29). */
const GAP = 0.5;
const GUESS = 0.4;

export interface Ghost {
  seat: string;
  x: number;
  y: number;
  vx: number;
  left: boolean;
  look: Look;
}
interface Villager {
  seat: string;
  runner: Runner;
  mind: Mind;
}

export class Race {
  /** Null for a phone that only looks on. */
  readonly me: Runner;
  readonly villagers: Villager[];
  private readonly others: (Ghost & { heard: boolean })[];
  /** Seconds since Go; below zero until then. */
  clock = -W.countSeconds;
  /** Finishes seen here: the player's own and the villagers'. */
  readonly times = new Map<string, number>();

  constructor(play: { grid: readonly string[]; times: Readonly<Record<string, number>> }, private readonly seat: string, villagers: ReadonlyMap<string, Skill>, private readonly since: number, heard: ReadonlyMap<string, Heard>, now: number, random: () => number = Math.random) {
    // DASH-15: a phone that was closed is back at its last checkpoint.
    const back = (s: string, pace: number) => runnerAt(heard.has(s) ? unpacked(heard.get(s)!.at).flags : 0, pace);
    this.me = back(seat, 1);
    this.villagers = play.grid.filter((s) => villagers.has(s)).map((s) => ({ seat: s, runner: back(s, villagers.get(s)!.pace), mind: new Mind(villagers.get(s)!.slips, random) }));
    this.others = play.grid.filter((s) => s !== seat && !villagers.has(s)).map((s) => ({ seat: s, x: START, y: 0, vx: 0, left: false, look: 0, heard: false }));
    this.clock = Math.max(this.clock, this.clockAt(now));
    for (const s of [seat, ...villagers.keys()]) if (play.times[s] !== undefined) this.times.set(s, play.times[s]! / 1000);
  }

  private clockAt = (now: number) => (now - this.since) / 1000 - W.countSeconds;

  /** Plays on to now. */
  advance(now: number, pad: Pad, heard: ReadonlyMap<string, Heard>): void {
    const until = this.clockAt(now);
    if (until <= 0) return void (this.clock = until);
    if (until - this.clock > GAP) {
      for (const r of [this.me, ...this.villagers.map((v) => v.runner)]) r.vx = 0;
      this.clock = until - STEP;
    }
    this.clock = Math.max(0, this.clock);
    while (this.clock + STEP <= until) {
      this.clock += STEP;
      // Past the finish they run on a little by themselves, and stand.
      this.step(this.seat, this.me, this.times.has(this.seat) ? { left: false, right: this.me.vx > 60, jump: false, pound: false } : pad);
      for (const v of this.villagers) this.step(v.seat, v.runner, v.mind.next(v.runner, this.clock));
    }
    for (const o of this.others) this.follow(o, heard.get(o.seat), now);
  }

  private step(seat: string, r: Runner, pad: Pad): void {
    run(r, pad, this.clock);
    if (finished(r) && !this.times.has(seat)) this.times.set(seat, this.clock);
  }

  /** On from where they were last heard, and drawn there little by little. */
  private follow(o: Ghost & { heard: boolean }, last: Heard | undefined, now: number): void {
    if (!last) return;
    const at = unpacked(last.at);
    const ago = Math.min(GUESS, Math.max(0, now - last.when) / 1000);
    const x = at.x + at.vx * ago;
    const y = at.look === 1 ? at.y + at.vy * ago - (W.gravity * ago * ago) / 2 : at.y + (at.look === 2 ? at.vy * ago : 0);
    // Far off is back at a checkpoint: there at once.
    const share = !o.heard || Math.hypot(x - o.x, y - o.y) > 120 ? 1 : 0.35;
    Object.assign(o, { x: o.x + (x - o.x) * share, y: o.y + (y - o.y) * share, vx: at.vx, left: at.left, look: at.look, heard: true });
  }

  /** Everyone else, as the player sees them: `playing` leaves out who has left. */
  ghosts(playing: (seat: string) => boolean): Ghost[] {
    return [...this.others, ...this.villagers.map(({ seat, runner: r }) => ({ seat, x: r.x, y: r.y, vx: r.vx, left: r.left, look: lookOf(r) }))].filter((g) => playing(g.seat));
  }
  farOf(seat: string): number {
    if (seat === this.seat) return this.me.x;
    return this.villagers.find((v) => v.seat === seat)?.runner.x ?? this.others.find((o) => o.seat === seat)?.x ?? 0;
  }
  /** What the room tells the others. */
  here(): Record<string, At> {
    const clock = Math.max(0, this.clock);
    return Object.fromEntries([[this.seat, packed(this.me, clock)], ...this.villagers.map((v) => [v.seat, packed(v.runner, clock)])]);
  }
}
