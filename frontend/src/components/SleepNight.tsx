import type { GameDate } from "@shared/types";
import { WINTURR_ABOUT, cropNames } from "@shared/crops";
import { pondFor } from "@shared/ponds";
import { tunnelFor } from "@shared/tunnels";
import { woodlandFor } from "@shared/woodlands";
import { MONTH_NAMES, hudDate } from "../calendar";
import { gameIcon, monthIcon } from "../icons";

// The night and the morning after sleeping, docs/design/time.md. The night is a full-screen cover:
// stars twinkle, the moon hangs, "Z"s float up; then the Sleep page says "Good morning!" (SLEEPUI-6).

/** Fixed star positions (percent of the screen), so the sky looks the same every night. */
const STARS: readonly [number, number][] = [
  [8, 12], [22, 6], [35, 18], [48, 9], [63, 15], [77, 5], [90, 13], [14, 30], [41, 34], [69, 28],
  [86, 38], [5, 47], [28, 52], [56, 46], [80, 55], [18, 70], [47, 66], [73, 72], [92, 64], [33, 82],
];

export function Night({ onTap }: { onTap?: () => void }) {
  return (
    <div
      data-testid="night"
      role="status"
      aria-label="Sleeping"
      onClick={onTap}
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

/** docs/ux/sleep.md: what a new month brings. */
function NewSeason({ date }: { date: GameDate }) {
  const crops = cropNames(date.month);
  return (
    <div data-testid="new-season" className="result-in flex flex-col items-center gap-2 rounded-2xl bg-peach-100/60 p-4">
      <img src={monthIcon(date.month)} alt="" width={64} height={64} className="h-16 w-16" />
      {date.month === "sprong" && <p className="font-rounded text-xl font-bold">A new year: Year {date.year}!</p>}
      <p className="font-rounded text-xl font-bold">A new season: {MONTH_NAMES[date.month]}!</p>
      <p>
        Open now: {pondFor(date.month).name}, {tunnelFor(date.month).name} and {woodlandFor(date.month).name}
      </p>
      <p>{crops ? `You can plant ${crops} this season.` : `Nothing new can be planted this season. ${WINTURR_ABOUT}`}</p>
    </div>
  );
}

/** SLEEPUI-6: the Sleep page after a night, instead of "Ready for tomorrow?". */
export function Morning({ date, onStart }: { date: GameDate; onStart: () => void }) {
  return (
    <section data-testid="morning" aria-labelledby="morning-title" className="night-in flex flex-col items-center gap-4 rounded-2xl bg-card p-5 text-center shadow-sm">
      <h2 id="morning-title" className="font-rounded text-3xl font-bold">Good morning!</h2>
      <p className="flex items-center gap-2 text-lg font-semibold">
        <img src={monthIcon(date.month)} alt="" width={28} height={28} className="h-7 w-7" />
        {hudDate(date)}
      </p>
      <p className="text-bark/80">You're rested, with full energy and health.</p>
      {date.day === 1 && date.dayCount > 0 && <NewSeason date={date} />}
      <button
        type="button"
        onClick={onStart}
        className="min-h-14 w-full rounded-2xl bg-peach-600 px-6 text-lg font-semibold text-white shadow-sm active:bg-peach-500"
      >
        Go to Todos
      </button>
    </section>
  );
}
