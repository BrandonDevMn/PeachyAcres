import type { UsedTool } from "./toolUse";

// How the avatar moves, docs/ux/avatar.md (AVATAR-14). The farmer is drawn facing right and flipped by the page.
// Angles are in degrees on the screen, clockwise, 0 pointing right: where the sleeve and the forearm point, and how far the
// tool's picture is turned. All of it is Claude's pick. A swing goes up behind the farmer, never past its face, and comes down in front, so
// it ends a whole turn on from where it began.

/** Joints on the frame (avatarLook.ts FRAME). */
export const SHOULDER = [253, 705] as const;
export const ELBOW = [195, 812] as const;
export const HAND = [184, 907] as const;

/** Where the sleeve and the forearm point in the picture. */
const SLEEVE_AT = 118;
const FOREARM_AT = 96;

/** Where a hand holds each tool's 48 by 48 picture, and how wide it's shown on the frame. */
export const GRIP: Record<UsedTool, { x: number; y: number; width: number }> = {
  pickaxe: { x: 12, y: 34, width: 384 },
  axe: { x: 13, y: 33, width: 384 },
  "fishing-pole": { x: 10, y: 36, width: 460 },
  "watering-can": { x: 23, y: 11, width: 300 },
  "milk-pail": { x: 24, y: 6, width: 280 },
  sword: { x: 9, y: 36, width: 400 },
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

const SWING = [pose(0, 105, 80, 75), pose(0.4, 268, 242, 249, -4), pose(0.52, 262, 235, 241, -5, "ease-in"), pose(0.66, 390, 372, 425, 6), pose(0.78, 393, 375, 428, 6), pose(1, 465, 440, 435)];
export const MOVES: Record<UsedTool, readonly Pose[]> = {
  pickaxe: SWING,
  axe: SWING,
  "fishing-pole": [pose(0, 100, 70, 50), pose(0.35, 285, 255, 248, -4, "ease-in"), pose(0.55, 410, 365, 398, 5), pose(0.85, 412, 368, 392, 4), pose(1, 460, 430, 410)],
  "watering-can": [pose(0, 80, 30, 0), pose(0.25, 35, -10, 0, 2), pose(0.45, 25, 2, 38, 6), pose(0.62, 27, 5, 30, 6), pose(0.8, 25, 2, 40, 6), pose(1, 80, 30, 0)],
  "milk-pail": [pose(0, 88, 50, 0), pose(0.35, 80, 70, 0, 9), pose(0.5, 80, 70, 8, 9), pose(0.8, 55, 5, 0, -2), pose(1, 88, 50, 0)],
  sword: [pose(0, 100, 75, 60), pose(0.35, 285, 250, 285, -5, "ease-in"), pose(0.55, 385, 370, 435, 8), pose(0.72, 395, 380, 445, 8), pose(1, 460, 435, 420)],
};

/** How long one move takes: less than Auto's pause between goes (ACT-15, BATTLEUI-7), so it never falls behind. */
export const MOVE_MS = 700;
/** The hop after it, and the slump, which stays down a while. */
export const HOP_MS = 450;
export const SLUMP_MS = 1100;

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
/** AVATAR-22: hit in a fight. Knocked back, and up again. */
export const FLINCH_MS = 380;
export const FLINCH: Keyframe[] = [
  { transform: "none" },
  { offset: 0.2, transform: "translateX(-9%) rotate(-9deg) scale(0.98, 1.01)" },
  { offset: 0.45, transform: "translateX(-7%) rotate(-6deg)" },
  { offset: 0.65, transform: "translateX(-9%) rotate(-7deg)" },
  { transform: "none" },
];
export const SLUMP: Keyframe[] = [
  { transform: "scale(1, 1)" },
  { offset: 0.2, transform: "rotate(9deg) scale(1.08, 0.78)" },
  { offset: 0.35, transform: "rotate(8deg) scale(1.06, 0.82)" },
  { offset: 0.8, transform: "rotate(8deg) scale(1.06, 0.82)" },
  { transform: "scale(1, 1)" },
];
