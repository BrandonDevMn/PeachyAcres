import type { GameDate } from "@shared/types";
import { formatDate } from "../calendar";
import { gameIcon, monthIcon } from "../icons";

// The night and the morning after sleeping, docs/specs/022-sleep.md rule 4. A full-screen cover:
// stars twinkle, the moon hangs, "Z"s float up; then "Good morning!" with the new date.

/** Fixed star positions (percent of the screen), so the sky looks the same every night. */
const STARS: readonly [number, number][] = [
  [8, 12], [22, 6], [35, 18], [48, 9], [63, 15], [77, 5], [90, 13], [14, 30], [41, 34], [69, 28],
  [86, 38], [5, 47], [28, 52], [56, 46], [80, 55], [18, 70], [47, 66], [73, 72], [92, 64], [33, 82],
];

export function Night() {
  return (
    <div
      data-testid="night"
      role="status"
      aria-label="Sleeping"
      className="night-in fixed inset-0 z-50 overflow-hidden bg-gradient-to-b from-[#101a44] to-[#2a2f6e]"
    >
      {STARS.map(([x, y], i) => (
        <span
          key={i}
          className="star absolute h-1 w-1 bg-yellow-100"
          style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(i % 5) * 0.3}s` }}
        />
      ))}
      <img src={gameIcon("moon")} alt="" width={96} height={96} className="absolute right-[12%] top-[14%] h-24 w-24" />
      <div className="absolute inset-x-0 top-[48%] flex justify-center gap-6 text-4xl font-bold text-white/90">
        {[0, 1, 2].map((i) => (
          <span key={i} className="zzz" style={{ animationDelay: `${i * 0.5}s` }}>
            Z
          </span>
        ))}
      </div>
    </div>
  );
}

export function Morning({ date, onStart }: { date: GameDate; onStart: () => void }) {
  return (
    <div
      data-testid="morning"
      className="night-in fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-gradient-to-b from-sky-200 to-peach-100 px-8 text-center text-bark"
    >
      <h2 className="text-3xl font-bold">Good morning!</h2>
      <p className="flex items-center gap-2 text-lg font-semibold">
        <img src={monthIcon(date.month)} alt="" width={28} height={28} className="h-7 w-7" />
        {formatDate(date)}
      </p>
      <button
        type="button"
        onClick={onStart}
        className="min-h-11 w-full max-w-xs rounded-xl bg-peach-600 px-6 py-3 font-semibold text-white active:bg-peach-500"
      >
        Start the day
      </button>
    </div>
  );
}
