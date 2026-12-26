import { balance } from "@shared/balance";

// Tug of War's fight with one fish, docs/design/mini-games.md (MINI-7): pure functions. It runs on the phone (MINI-5).

const T = balance.miniGames.tug;
/** Steps are this short, whatever the screen's speed, so every phone fights the same. */
export const STEP = 1 / 120;

export interface Fight {
  /** 0 far, 1 landed. */
  way: number;
  /** 0 slack, 1 as tight as it goes. */
  strain: number;
  /** Seconds in the red, one after the other. */
  inRed: number;
  pulling: boolean;
  /** Seconds until it starts or stops pulling. */
  left: number;
  time: number;
  state: "on" | "landed" | "away";
}

const between = ([least, most]: readonly number[], random: () => number) => least! + random() * (most! - least!);

export const newFight = (random: () => number): Fight => ({ way: T.start, strain: 0, inRed: 0, pulling: false, left: between(T.calm, random), time: 0, state: "on" });

export function stepFight(f: Fight, holding: boolean, random: () => number, dt = STEP): Fight {
  if (f.state !== "on") return f;
  let { pulling, left } = f;
  left -= dt;
  if (left <= 0) {
    pulling = !pulling;
    left = between(pulling ? T.pull : T.calm, random);
  }
  const strain = Math.max(0, Math.min(1, f.strain + dt * (holding ? (pulling ? T.strainPulled : T.strain) : -T.ease)));
  const inRed = strain >= T.red ? f.inRed + dt : 0;
  const way = Math.max(0, Math.min(1, f.way + dt * (holding && !pulling ? T.reel : holding ? 0 : -T.slip)));
  const time = f.time + dt;
  const state = way >= 1 ? "landed" : inRed >= T.redSeconds || time >= T.seconds ? "away" : "on";
  return { way, strain, inRed, pulling, left, time, state };
}
