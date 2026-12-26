// The four holes, docs/design/golf.md (GOLF-9 to GOLF-12). A course is 300 wide and 400 tall, measured from its top left. Every thing is where
// its base touches the ground. Claude's layouts.

export const WIDTH = 300;
export const HEIGHT = 400;
/** Half as thick as a fence is, and how far the outer one's middle is from the edge. */
export const FENCE = 5;

export type Season = "spring" | "summer" | "fall" | "winter";
export type Hazard = "pond" | "soil" | "leaves" | "ice";
export type Block = "hay" | "rock" | "cow" | "chicken";
export type Smash = "pot" | "crate" | "pumpkin" | "snowman";

export interface Spot {
  x: number;
  y: number;
}
export interface Course {
  season: Season;
  name: string;
  tee: Spot;
  hole: Spot;
  /** Fences inside the course, end to end. */
  fences: readonly (readonly [number, number, number, number])[];
  blocks: readonly ({ what: Block; r: number } & Spot)[];
  smash: Smash;
  things: readonly (Spot & { r: number })[];
  /** `w`: how wide its picture is. */
  hazards: readonly ({ what: Hazard; w: number } & Spot)[];
  /** The gaps to go through, from the tee up, where the hole can't be reached straight. Villagers use them (GOLF-14). */
  way: readonly Spot[];
}

/** How far a ball has to go, through the gaps still above it, and where that starts. */
export function wayFrom(course: Course, from: Spot): { next: Spot; far: number } {
  const left = [...course.way.filter((s) => s.y < from.y - 4), course.hole];
  let far = 0;
  let at = from;
  for (const s of left) {
    far += Math.hypot(s.x - at.x, s.y - at.y);
    at = s;
  }
  return { next: left[0]!, far };
}

const pots = (...at: [number, number][]) => at.map(([x, y]) => ({ x, y, r: 10 }));

export const COURSES: readonly Course[] = [
  {
    season: "spring",
    name: "Spring",
    tee: { x: 150, y: 362 },
    hole: { x: 150, y: 52 },
    fences: [
      [70, 128, 118, 128],
      [182, 128, 230, 128],
    ],
    blocks: [
      { what: "hay", x: 40, y: 300, r: 17 },
      { what: "hay", x: 262, y: 300, r: 17 },
      { what: "chicken", x: 250, y: 76, r: 11 },
    ],
    smash: "pot",
    things: pots([136, 142], [164, 142], [60, 210], [240, 210]),
    hazards: [{ what: "pond", x: 150, y: 226, w: 120 }],
    way: [],
  },
  {
    season: "summer",
    name: "Summer",
    tee: { x: 56, y: 360 },
    hole: { x: 244, y: 50 },
    fences: [
      [10, 278, 150, 278],
      [150, 132, 290, 132],
    ],
    blocks: [
      { what: "cow", x: 238, y: 330, r: 18 },
      { what: "rock", x: 50, y: 96, r: 15 },
      { what: "hay", x: 32, y: 206, r: 17 },
    ],
    smash: "crate",
    things: pots([176, 278], [202, 278], [124, 132], [98, 132], [196, 60]),
    hazards: [{ what: "soil", x: 150, y: 205, w: 92 }],
    way: [
      { x: 236, y: 268 },
      { x: 62, y: 124 },
    ],
  },
  {
    season: "fall",
    name: "Fall",
    tee: { x: 150, y: 362 },
    hole: { x: 150, y: 48 },
    fences: [
      [10, 196, 72, 164],
      [228, 164, 290, 196],
    ],
    blocks: [
      { what: "hay", x: 150, y: 222, r: 17 },
      { what: "cow", x: 58, y: 100, r: 18 },
      { what: "chicken", x: 246, y: 104, r: 11 },
    ],
    smash: "pumpkin",
    things: [
      { x: 104, y: 122, r: 12 },
      { x: 135, y: 112, r: 12 },
      { x: 166, y: 112, r: 12 },
      { x: 197, y: 122, r: 12 },
      { x: 56, y: 316, r: 12 },
      { x: 244, y: 316, r: 12 },
    ],
    hazards: [
      { what: "leaves", x: 84, y: 246, w: 84 },
      { what: "leaves", x: 216, y: 246, w: 84 },
    ],
    way: [],
  },
  {
    season: "winter",
    name: "Winter",
    tee: { x: 62, y: 360 },
    hole: { x: 226, y: 62 },
    fences: [
      [94, 390, 94, 318],
      [150, 10, 150, 78],
    ],
    blocks: [
      { what: "rock", x: 258, y: 340, r: 15 },
      { what: "rock", x: 44, y: 110, r: 15 },
      { what: "hay", x: 264, y: 150, r: 17 },
    ],
    smash: "snowman",
    things: pots([190, 104], [218, 114], [246, 104], [128, 300]),
    hazards: [{ what: "ice", x: 146, y: 206, w: 190 }],
    way: [],
  },
];
