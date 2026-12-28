// The holes, four for each season, docs/design/golf.md (GOLF-1, GOLF-9 to GOLF-12, GOLF-21). A course is 300 wide and 400 tall, measured from its top left. Every thing is where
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

const at = (r: number, ...spots: [number, number][]) => spots.map(([x, y]) => ({ x, y, r }));

export const SEASONS = ["spring", "summer", "fall", "winter"] as const;
/** GOLF-11: what each season has to smash. */
const SMASH: Record<Season, Smash> = { spring: "pot", summer: "crate", fall: "pumpkin", winter: "snowman" };
const of = (season: Season, ...courses: Omit<Course, "season" | "smash">[]): readonly Course[] => courses.map((c) => ({ ...c, season, smash: SMASH[season] }));

export const COURSES: Readonly<Record<Season, readonly Course[]>> = {
  spring: of(
    "spring",
    {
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
      things: at(10, [136, 142], [164, 142], [60, 210], [240, 210]),
      hazards: [{ what: "pond", x: 150, y: 226, w: 120 }],
      way: [],
    },
    {
      tee: { x: 60, y: 362 },
      hole: { x: 240, y: 52 },
      fences: [],
      blocks: [{ what: "hay", x: 240, y: 300, r: 17 }, { what: "rock", x: 62, y: 120, r: 15 }, { what: "chicken", x: 150, y: 70, r: 11 }],
      things: at(10, [208, 62], [220, 82], [244, 92]),
      hazards: [{ what: "pond", x: 150, y: 207, w: 120 }],
      way: [],
    },
    {
      tee: { x: 60, y: 350 },
      hole: { x: 240, y: 60 },
      fences: [[10, 270, 180, 270], [120, 150, 290, 150]],
      blocks: [{ what: "cow", x: 240, y: 340, r: 18 }, { what: "chicken", x: 150, y: 80, r: 11 }, { what: "hay", x: 40, y: 60, r: 17 }],
      things: at(10, [204, 270], [96, 150], [70, 150], [204, 60]),
      hazards: [{ what: "pond", x: 236, y: 205, w: 80 }],
      way: [{ x: 236, y: 258 }, { x: 66, y: 140 }],
    },
    {
      tee: { x: 150, y: 362 },
      hole: { x: 150, y: 110 },
      fences: [[100, 152, 200, 152]],
      blocks: [{ what: "rock", x: 60, y: 60, r: 15 }, { what: "rock", x: 240, y: 60, r: 15 }, { what: "chicken", x: 150, y: 46, r: 11 }],
      things: at(10, [62, 152], [238, 152], [150, 312]),
      hazards: [{ what: "pond", x: 150, y: 236, w: 120 }],
      way: [{ x: 62, y: 140 }],
    },
  ),
  summer: of(
    "summer",
    {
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
      things: at(10, [176, 278], [202, 278], [124, 132], [98, 132], [196, 60]),
      hazards: [{ what: "soil", x: 150, y: 205, w: 92 }],
      way: [
        { x: 236, y: 268 },
        { x: 62, y: 124 },
      ],
    },
    {
      tee: { x: 150, y: 362 },
      hole: { x: 150, y: 50 },
      fences: [[80, 220, 220, 220]],
      blocks: [{ what: "cow", x: 62, y: 110, r: 18 }, { what: "hay", x: 238, y: 110, r: 17 }],
      things: at(10, [36, 220], [60, 220], [240, 220], [264, 220]),
      hazards: [{ what: "soil", x: 150, y: 132, w: 90 }],
      way: [{ x: 252, y: 208 }],
    },
    {
      tee: { x: 244, y: 360 },
      hole: { x: 56, y: 56 },
      fences: [[110, 10, 110, 110], [10, 190, 190, 190]],
      blocks: [{ what: "cow", x: 60, y: 300, r: 18 }, { what: "hay", x: 130, y: 262, r: 17 }, { what: "rock", x: 262, y: 60, r: 15 }],
      things: at(10, [214, 190], [240, 190], [266, 190], [56, 100]),
      hazards: [{ what: "soil", x: 196, y: 110, w: 100 }],
      way: [{ x: 238, y: 178 }, { x: 104, y: 146 }],
    },
    {
      tee: { x: 56, y: 360 },
      hole: { x: 230, y: 60 },
      fences: [[84, 184, 204, 236]],
      blocks: [{ what: "rock", x: 40, y: 186, r: 15 }, { what: "hay", x: 264, y: 150, r: 17 }],
      things: at(10, [196, 84], [214, 100], [150, 60]),
      hazards: [{ what: "soil", x: 92, y: 110, w: 90 }, { what: "soil", x: 236, y: 296, w: 80 }],
      way: [{ x: 232, y: 224 }],
    },
  ),
  fall: of(
    "fall",
    {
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
      things: at(12, [104, 122], [135, 112], [166, 112], [197, 122], [56, 316], [244, 316]),
      hazards: [
        { what: "leaves", x: 84, y: 246, w: 84 },
        { what: "leaves", x: 216, y: 246, w: 84 },
      ],
      way: [],
    },
    {
      tee: { x: 60, y: 362 },
      hole: { x: 240, y: 52 },
      fences: [[150, 390, 150, 190], [150, 10, 150, 88]],
      blocks: [{ what: "cow", x: 60, y: 84, r: 18 }, { what: "hay", x: 262, y: 300, r: 17 }],
      things: at(12, [150, 140], [204, 70], [222, 90], [246, 98]),
      hazards: [{ what: "leaves", x: 84, y: 256, w: 84 }, { what: "leaves", x: 222, y: 170, w: 80 }],
      way: [{ x: 152, y: 140 }],
    },
    {
      tee: { x: 150, y: 362 },
      hole: { x: 60, y: 60 },
      fences: [[10, 130, 122, 130], [120, 256, 200, 256]],
      blocks: [{ what: "cow", x: 56, y: 300, r: 18 }, { what: "chicken", x: 246, y: 300, r: 11 }, { what: "rock", x: 246, y: 90, r: 15 }],
      things: at(12, [150, 130], [180, 130], [210, 130], [104, 60]),
      hazards: [{ what: "leaves", x: 206, y: 186, w: 96 }],
      way: [{ x: 160, y: 118 }],
    },
    {
      tee: { x: 240, y: 362 },
      hole: { x: 150, y: 60 },
      fences: [[50, 206, 160, 256]],
      blocks: [{ what: "hay", x: 166, y: 112, r: 17 }, { what: "hay", x: 200, y: 98, r: 17 }, { what: "cow", x: 56, y: 80, r: 18 }],
      things: at(12, [120, 300], [240, 170], [262, 180], [118, 96]),
      hazards: [{ what: "leaves", x: 226, y: 240, w: 90 }, { what: "leaves", x: 100, y: 146, w: 80 }],
      way: [{ x: 110, y: 104 }],
    },
  ),
  winter: of(
    "winter",
    {
      tee: { x: 62, y: 360 },
      hole: { x: 226, y: 62 },
      fences: [
        [94, 390, 94, 318],
        [150, 10, 150, 78],
        [128, 140, 244, 134],
      ],
      blocks: [
        { what: "rock", x: 258, y: 340, r: 15 },
        { what: "rock", x: 44, y: 110, r: 15 },
        { what: "hay", x: 264, y: 150, r: 17 },
      ],
      things: at(10, [190, 104], [218, 114], [246, 104], [128, 300]),
      hazards: [{ what: "ice", x: 146, y: 206, w: 190 }],
      way: [{ x: 104, y: 132 }, { x: 160, y: 108 }],
    },
    {
      tee: { x: 150, y: 362 },
      hole: { x: 150, y: 50 },
      fences: [[108, 152, 192, 152]],
      blocks: [{ what: "rock", x: 50, y: 90, r: 15 }, { what: "rock", x: 250, y: 90, r: 15 }],
      things: at(10, [84, 152], [216, 152], [128, 84], [172, 84]),
      hazards: [{ what: "ice", x: 150, y: 246, w: 180 }],
      way: [{ x: 72, y: 140 }],
    },
    {
      tee: { x: 240, y: 360 },
      hole: { x: 60, y: 60 },
      fences: [[290, 270, 110, 270], [10, 160, 190, 160]],
      blocks: [{ what: "hay", x: 50, y: 350, r: 17 }, { what: "rock", x: 264, y: 60, r: 15 }],
      things: at(10, [84, 270], [214, 160], [100, 70], [84, 96]),
      hazards: [{ what: "ice", x: 150, y: 214, w: 120 }],
      way: [{ x: 62, y: 258 }, { x: 236, y: 148 }],
    },
    {
      tee: { x: 60, y: 360 },
      hole: { x: 150, y: 150 },
      fences: [[104, 190, 196, 190], [196, 190, 196, 104]],
      blocks: [{ what: "rock", x: 240, y: 52, r: 15 }, { what: "hay", x: 250, y: 330, r: 17 }, { what: "cow", x: 56, y: 60, r: 18 }],
      things: at(10, [82, 190], [54, 190], [150, 104], [116, 130]),
      hazards: [{ what: "ice", x: 222, y: 262, w: 110 }],
      way: [{ x: 66, y: 166 }],
    },
  ),
};
