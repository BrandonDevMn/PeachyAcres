import { balance } from "@shared/balance";

// Chop Chop's tree, docs/design/mini-games.md (MINI-10): pure functions. It runs on the phone (MINI-2).

const C = balance.miniGames.chop;
export type Side = "left" | "right";
/** Pieces above the last one to chop, so the tree never runs out on screen. */
const SPARE = 12;

export interface Tree {
  /** Where each piece's branch is, from the ground up. */
  branches: readonly (Side | null)[];
  /** Pieces chopped: the one at the ground is branches[chopped]. */
  chopped: number;
  /** Chops the round takes. */
  chops: number;
  side: Side;
  bumped: boolean;
}

export function newTree(logs: number, random: () => number): Tree {
  const chops = logs * C.chopsPerLog;
  const branches: (Side | null)[] = [null, null];
  while (branches.length < chops + SPARE) {
    const side = random() * 100 < C.branches ? (random() < 0.5 ? "left" : "right") : null;
    const before = branches.at(-1);
    // Never one side straight after the other: nobody could get past.
    branches.push(side && before && before !== side ? null : side);
  }
  return { branches, chopped: 0, chops, side: "left", bumped: false };
}

/** A chop from a side: under a branch there already, or one that drops onto it, is a bump. */
export function chop(t: Tree, side: Side): Tree {
  if (chopOver(t)) return t;
  if (t.branches[t.chopped] === side) return { ...t, side, bumped: true };
  const chopped = t.chopped + 1;
  return { ...t, side, chopped, bumped: t.branches[chopped] === side };
}
export const chopOver = (t: Tree): boolean => t.bumped || t.chopped >= t.chops;

/** The chop that finishes a log, and the one that shakes its beehive loose. */
export const logAt = (log: number): number => (log + 1) * C.chopsPerLog;
export const hiveAt = (log: number): number => logAt(log) - 2;
/** Which logs have a beehive over them. */
export function hivesIn(logs: number, random: () => number): number[] {
  const left = Array.from({ length: logs }, (_, i) => i);
  return Array.from({ length: Math.min(logs, C.hives) }, () => left.splice(Math.floor(random() * left.length), 1)[0]!).sort((a, b) => a - b);
}
