import type { UsedTool } from "./toolUse";

// How the farmer on the bar moves, docs/ux/avatar.md (AVATAR-14). The farmer is drawn facing right and flipped by the page.
// Angles are in degrees on the screen, clockwise, 0 pointing right: where the sleeve and the forearm point, and how far the
// tool's picture is turned. All of it is Claude's pick.

/** Joints and grips on a piece of the farmer (255 by 450), scripts/make-avatar.py. */
export const PIECE = { width: 255, height: 450 };
export const SHOULDER = [73.5, 212] as const;
export const ELBOW = [44.5, 265.5] as const;
export const HAND = [39, 313] as const;

/** Where the sleeve and the forearm point in the picture. */
const SLEEVE_AT = 118;
const FOREARM_AT = 96;

/** Where a hand holds each tool's 48 by 48 picture, and how wide it's shown on a piece. */
export const GRIP: Record<UsedTool, { x: number; y: number; width: number }> = {
  pickaxe: { x: 12, y: 34, width: 192 },
  axe: { x: 13, y: 33, width: 192 },
  "fishing-pole": { x: 10, y: 36, width: 230 },
  "watering-can": { x: 23, y: 11, width: 150 },
  "milk-pail": { x: 24, y: 6, width: 140 },
  sword: { x: 9, y: 36, width: 200 },
};

interface Pose {
  /** 0 to 1 through the move. */
  at: number;
  sleeve: number;
  forearm: number;
  tool: number;
  /** How far the body leans forward. */
  lean: number;
  /** How it speeds up on the way to the next pose. */
  ease?: string;
}
const pose = (at: number, sleeve: number, forearm: number, tool: number, lean = 0, ease = "ease-in-out"): Pose => ({ at, sleeve, forearm, tool, lean, ease });

const SWING = [pose(0, 92, 45, 14), pose(0.4, -92, -118, -111, -4), pose(0.52, -98, -125, -119, -5, "ease-in"), pose(0.66, 30, 12, 65, 6), pose(0.78, 33, 15, 68, 6), pose(1, 92, 45, 14)];
export const MOVES: Record<UsedTool, readonly Pose[]> = {
  pickaxe: SWING,
  axe: SWING,
  "fishing-pole": [pose(0, 88, 30, 0), pose(0.35, -70, -105, -112, -4, "ease-in"), pose(0.55, 50, 5, 38, 5), pose(0.85, 52, 8, 32, 4), pose(1, 88, 30, 0)],
  "watering-can": [pose(0, 80, 30, 0), pose(0.25, 35, -10, 0, 2), pose(0.45, 25, 2, 38, 6), pose(0.62, 27, 5, 30, 6), pose(0.8, 25, 2, 40, 6), pose(1, 80, 30, 0)],
  "milk-pail": [pose(0, 88, 50, 0), pose(0.35, 80, 70, 0, 9), pose(0.5, 80, 70, 8, 9), pose(0.8, 55, 5, 0, -2), pose(1, 88, 50, 0)],
  sword: [pose(0, 90, 30, 0), pose(0.35, -70, -110, -75, -5, "ease-in"), pose(0.55, 25, 10, 75, 8), pose(0.72, 35, 20, 85, 8), pose(1, 90, 30, 0)],
};

/** How long one move takes: less than Auto's pause between goes (ACT-15, BATTLEUI-7), so it never falls behind. */
export const MOVE_MS = 700;
/** The hop and the slump after it. */
export const REACT_MS = 450;

export interface Tracks {
  sleeve: Keyframe[];
  forearm: Keyframe[];
  tool: Keyframe[];
  body: Keyframe[];
}
/** The same move for each piece: the forearm hangs from the sleeve and the tool from the forearm, so each turns only by what's left. */
export function tracks(kind: UsedTool): Tracks {
  const turn = (by: (p: Pose) => number) => MOVES[kind].map((p) => ({ offset: p.at, easing: p.ease, transform: `rotate(${by(p)}deg)` }));
  return {
    sleeve: turn((p) => p.sleeve - SLEEVE_AT),
    forearm: turn((p) => p.forearm - FOREARM_AT - (p.sleeve - SLEEVE_AT)),
    tool: turn((p) => p.tool - (p.forearm - FOREARM_AT)),
    body: turn((p) => p.lean),
  };
}

export const HOP: Keyframe[] = [
  { transform: "scale(1, 1)" },
  { offset: 0.15, transform: "scale(1.05, 0.93)" },
  { offset: 0.45, transform: "translateY(-16%) scale(0.98, 1.03)" },
  { offset: 0.8, transform: "scale(1.04, 0.95)" },
  { transform: "scale(1, 1)" },
];
export const SLUMP: Keyframe[] = [
  { transform: "scale(1, 1)" },
  { offset: 0.35, transform: "rotate(5deg) scale(1.03, 0.92)" },
  { offset: 0.75, transform: "rotate(5deg) scale(1.03, 0.92)" },
  { transform: "scale(1, 1)" },
];
