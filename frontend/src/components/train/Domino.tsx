import { TRAIN_PICTURES } from "../../icons";
import type { Domino as Tile } from "../../train/game";

// A domino, docs/design/mexican-train.md: the user's blank picture with the dots drawn on it, so there's one picture and not 91.

/** Each number has its own color, to tell 7 from 8 at a glance (TRAIN-24). */
const COLORS = ["", "#1f6fc4", "#2f7d32", "#c62828", "#6a3fa0", "#1b3f8b", "#b3560b", "#a3246f", "#00707a", "#5b6b12", "#d0431f", "#454f59", "#7a4524"];
const L = 11;
const M = 25;
const R = 39;
/** Where the dots of each number go on a half, 50 by 50. */
const three: readonly (readonly [number, number])[][] = [
  [],
  [[M, M]],
  [[L, L], [R, R]],
  [[L, L], [M, M], [R, R]],
  [[L, L], [R, L], [L, R], [R, R]],
  [[L, L], [R, L], [M, M], [L, R], [R, R]],
  [[L, L], [R, L], [L, M], [R, M], [L, R], [R, R]],
  [[L, L], [R, L], [L, M], [M, M], [R, M], [L, R], [R, R]],
  [[L, L], [M, L], [R, L], [L, M], [R, M], [L, R], [M, R], [R, R]],
  [[L, L], [M, L], [R, L], [L, M], [M, M], [R, M], [L, R], [M, R], [R, R]],
];
const rows = [9.5, 20, 30.5, 41];
const sides = rows.flatMap((y) => [[L, y], [R, y]] as [number, number][]);
const DOTS = [...three, [...sides, [M, rows[0]!], [M, rows[3]!]], [...sides, [M, rows[0]!], [M, M], [M, rows[3]!]], [...sides, ...rows.map((y) => [M, y] as [number, number])]] as const;

const Half = ({ n, y }: { n: number; y: number }) => (
  <g fill={COLORS[n]} transform={`translate(0 ${y})`}>
    {DOTS[n]!.map(([x, dy], i) => (
      <circle key={i} cx={x} cy={dy} r={n > 9 ? 4.6 : 5.4} />
    ))}
  </g>
);

export const spoken = ([a, b]: Tile): string => (a === b ? `double ${a}` : `${a} and ${b}`);

/** Standing up its first number is on top; lying down, on the left. */
export default function Domino({ tile, lying = false, label, className = "" }: { tile: Tile; lying?: boolean; /** Read aloud, unless what it's in says it. */ label?: string; className?: string }) {
  return (
    <svg viewBox={lying ? "0 0 100 50" : "0 0 50 100"} className={`block ${className}`} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <g transform={lying ? "translate(0 50) rotate(-90)" : undefined}>
        <image href={TRAIN_PICTURES.domino} width={50} height={100} preserveAspectRatio="none" />
        <Half n={tile[0]} y={0} />
        <Half n={tile[1]} y={50} />
      </g>
    </svg>
  );
}
