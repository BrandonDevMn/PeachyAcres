import { balance } from "@shared/balance";
import { SKILL } from "../golf/game";
import type { VillagerId } from "../rooms/villagers";
import { DOT, radiusOf, reachOf, turnTo } from "./body";
import type { Field, Snake } from "./field";

// How villagers play, docs/design/garden-snakes.md (SNAKE-18): they look around eight times a second and pick the best way to go.

const S = balance.snakes;
export const LOOK_SECONDS = 0.125;
/** The ways looked at, off from straight on. */
const WAYS = [0, 0.3, -0.3, 0.65, -0.65, 1.05, -1.05, 1.5, -1.5, 2, -2, 2.6, -2.6];
/** Room kept beside others, how near a rival must be to be gone for, and for how long. */
const GAP = 7;
const NEAR = 210;
const BOLD_SECONDS = 1.6;
const SLIP_SECONDS = 0.45;

export interface Hand {
  /** Where to, or null for straight on. */
  want: number | null;
  fast: boolean;
}

export class Mind {
  private slipping = 0;
  private rival: { seat: string; left: number } | null = null;
  private readonly skill;
  constructor(who: VillagerId, private readonly random: () => number) {
    this.skill = S.villagers[SKILL[who]];
  }

  private toEdge(me: Snake, way: number): number {
    const r = radiusOf(me.len);
    const wall = (p: number, d: number) => (d > 0.01 ? (S.field - r - p) / d : d < -0.01 ? (r - p) / d : Infinity);
    return Math.min(wall(me.body.x, Math.cos(way)), wall(me.body.y, Math.sin(way)));
  }

  /** How far it is clear that way, up to what this one sees. */
  private clear(field: Field, me: Snake, way: number, others: readonly Snake[]): number {
    const { sees } = this.skill;
    const [cos, sin] = [Math.cos(way), Math.sin(way)];
    const r = radiusOf(me.len);
    const { x, y } = me.body;
    let free = Math.min(sees, Math.max(0, this.toEdge(me, way)));
    for (const o of others) {
      const wide = r + radiusOf(o.len) + GAP;
      const { dots } = o.body;
      const stop = Math.max(0, dots.length - Math.ceil(reachOf(o.len) / DOT));
      const see = (px: number, py: number) => {
        const [dx, dy] = [px - x, py - y];
        const on = dx * cos + dy * sin;
        if (on > 0 && on - wide < free && Math.abs(dx * sin - dy * cos) < wide) free = Math.max(0, on - wide);
      };
      for (let i = dots.length - 1; i >= stop; i -= 2) see(dots[i]!.x, dots[i]!.y);
      // Where its head is about to be.
      for (const ahead of [0, 25, 50]) see(o.body.x + Math.cos(o.body.angle) * ahead, o.body.y + Math.sin(o.body.angle) * ahead);
    }
    return free;
  }

  look(field: Field, me: Snake): Hand {
    const { sees, slips, bold } = this.skill;
    const { x, y, angle } = me.body;
    const others = field.alive.filter((o) => o !== me);
    if (this.rival && (this.rival.left -= LOOK_SECONDS) <= 0) this.rival = null;
    if (!this.rival && this.random() * 100 < bold) {
      const near = others.find((o) => o.safe === 0 && Math.hypot(o.body.x - x, o.body.y - y) < NEAR);
      if (near) this.rival = { seat: near.seat, left: BOLD_SECONDS };
    }
    const rival = this.rival && others.find((o) => o.seat === this.rival!.seat);
    let goal: { x: number; y: number } | null = null;
    if (rival) goal = { x: rival.body.x + Math.cos(rival.body.angle) * 95, y: rival.body.y + Math.sin(rival.body.angle) * 95 };
    else {
      let best = Infinity;
      for (const c of field.crops.values()) {
        const far = Math.hypot(c.x - x, c.y - y);
        // Behind costs a turn, and what can't be turned to would be circled forever.
        const off = Math.abs(turnTo(angle, Math.atan2(c.y - y, c.x - x)));
        const byEdge = Math.min(c.x, c.y, S.field - c.x, S.field - c.y) < 45 ? 250 : 0;
        const cost = far + off * 60 + (far < 75 && off > 1 ? 400 : 0) + byEdge;
        if (cost < best) [best, goal] = [cost, c];
      }
    }
    const to = goal ? Math.atan2(goal.y - y, goal.x - x) : angle;
    // The hedge doesn't move: it takes somebody else's snake to surprise them.
    if ((this.slipping > 0 || this.random() * 100 < slips) && Math.min(this.toEdge(me, to), this.toEdge(me, angle)) > 110) {
      this.slipping = this.slipping > 0 ? this.slipping - LOOK_SECONDS : SLIP_SECONDS;
      return { want: to, fast: false };
    }
    let best = { score: -Infinity, way: angle, free: 0 };
    for (const off of [...WAYS, turnTo(angle, to)]) {
      const way = angle + off;
      const free = this.clear(field, me, way, others);
      const score = (free / sees) * 3 - (free < 45 ? 5 : free < 90 ? 1.5 : 0) + Math.cos(turnTo(way, to)) - Math.abs(off) * 0.12;
      if (score > best.score) best = { score, way, free };
    }
    return { want: best.way, fast: !!rival && me.len > S.startLength + 6 && best.free > 100 };
  }
}
