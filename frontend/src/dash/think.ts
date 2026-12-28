import { balance } from "@shared/balance";
import { GOAL } from "./level";
import { IDLE, type Pad, type Runner, STEP, finished, run } from "./run";

// How villagers play, docs/design/peachy-dash.md (DASH-18, DASH-19). Everything that moves is only a question of the clock, so they can
// play the next two seconds in their heads: they look for a few moves in a row that get them on, and then do those.

const W = balance.dash;

type Move = "run" | "jump" | "hop" | "wait" | "back";
/** Tried in this order: getting on comes first. */
const MOVES: readonly Move[] = ["run", "jump", "hop", "wait", "back"];
/** How long A is held, and how long a move is that doesn't end by landing, in steps. */
const HELD = { hop: 5, jump: 26 } as const;
const LONG = { run: 9, wait: 14, back: 40 } as const;
const MOST = 80;
/** How far they look, and how many moves they try before taking the best so far. */
const AHEAD = 115;
const TRIES = 260;
/** How long somebody who slips just runs. */
const SLIP_SECONDS = 1.2;

const padOf = (move: Move, step: number): Pad => {
  if (move === "wait") return IDLE;
  if (move === "back") return { ...IDLE, left: true };
  return { ...IDLE, right: true, jump: (move === "hop" || move === "jump") && step < HELD[move] };
};
/** Whether a move is done. */
const ends = (move: Move, step: number, r: Runner): boolean => (move === "jump" || move === "hop" ? (step > 6 && r.onGround) || step >= MOST : step >= LONG[move] && (r.onGround || step >= MOST));

interface Way {
  at: Runner;
  moves: readonly Move[];
  steps: number;
  worth: number;
}

export class Mind {
  private moves: Move[] = [];
  private step = 0;
  /** Where it was last decided whether a danger catches them, and until when they don't look. */
  private met = -999;
  private blind = 0;

  constructor(private readonly slips: number, private readonly random: () => number) {}

  next(r: Runner, clock: number): Pad {
    if (r.hurt > 0 || r.x > GOAL + 40) {
      this.moves = [];
      this.step = 0;
      this.met = -999;
      this.blind = 0;
      return IDLE;
    }
    if (this.moves.length && ends(this.moves[0]!, this.step, r)) {
      this.moves.shift();
      this.step = 0;
    }
    if (!this.moves.length) this.moves = this.choose(r, clock);
    return padOf(this.moves[0]!, this.step++);
  }

  private choose(r: Runner, clock: number): Move[] {
    if (clock < this.blind) return ["run"];
    // Always on from the place that promises most: how far it is, and how far one could still get from there.
    const could = (W.topSpeed * r.pace) / 60;
    const open: Way[] = [{ at: r, moves: [], steps: 0, worth: 0 }];
    let best: Way | null = null;
    let least: Way | null = null;
    for (let tries = 0; tries < TRIES && open.length && !best; ) {
      let pick = 0;
      open.forEach((w, i) => w.worth > open[pick]!.worth && (pick = i));
      const from = open.splice(pick, 1)[0]!;
      if (from.steps >= AHEAD || finished(from.at)) {
        best = from;
        break;
      }
      for (const move of MOVES) {
        // Back is only for room to run.
        if (move === "back" && from.moves.length) continue;
        tries++;
        const at = { ...from.at };
        let n = 0;
        while (!ends(move, n, at) && at.hurt <= 0 && !finished(at)) {
          run(at, padOf(move, n), clock + (from.steps + n) * STEP);
          n++;
        }
        const steps = from.steps + n;
        const way: Way = { at, moves: [...from.moves, move], steps, worth: at.x + Math.max(0, AHEAD - steps) * could - from.moves.length * 0.01 };
        if (at.hurt > 0) {
          if (!least || steps > least.steps) least = way;
        } else open.push(way);
      }
    }
    // Nothing gets them all the way: the longest that hurts nobody, or else the longest.
    best ??= open.reduce<Way | null>((a, w) => (!a || w.steps * could * 0.5 + w.worth > a.steps * could * 0.5 + a.worth ? w : a), null) ?? least!;
    if (!best.moves.length) return ["wait"];
    // DASH-19: something they can't just run past. Once for each, it may catch them.
    if (best.moves.some((m) => m !== "run") && Math.abs(r.x - this.met) > 180) {
      this.met = r.x;
      if (this.random() < this.slips) {
        this.blind = clock + SLIP_SECONDS;
        return ["run"];
      }
    }
    // The last of it was a guess: what's after it wasn't looked at.
    return best.moves.slice(0, Math.max(1, Math.ceil(best.moves.length / 2)));
  }
}
