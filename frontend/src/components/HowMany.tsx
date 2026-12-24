import { type ReactNode, useState } from "react";

// INV-10: − / a number to type / + and All, then what to do with that many. With only one to choose there's nothing
// to ask, so only the buttons show.

const step = "flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-peach-100 text-xl font-bold text-bark disabled:opacity-40";

export default function HowMany({ max, name, all = true, children }: {
  max: number;
  name: string;
  /** Without "All" where the most isn't what's there (an admin's adds). */
  all?: boolean;
  /** The buttons; null while the number isn't one from 1 to `max`. */
  children: (n: number | null) => ReactNode;
}) {
  const [typed, setTyped] = useState("1");
  const n = typed === "" ? 0 : Number(typed);
  const ok = n >= 1 && n <= max;
  return (
    <div className="flex w-full flex-col gap-2">
      {max > 1 && (
        <div className="flex items-center gap-2">
          <button type="button" aria-label={`Fewer ${name}`} disabled={n <= 1} onClick={() => setTyped(String(Math.min(n - 1, max)))} className={step}>
            −
          </button>
          <input
            aria-label="How many"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value.replace(/[^0-9]/g, "").slice(0, 9))}
            className="min-h-11 min-w-0 flex-1 rounded-xl border-2 border-peach-100 bg-white px-2 text-center text-lg font-bold tabular-nums"
          />
          <button type="button" aria-label={`More ${name}`} disabled={n >= max} onClick={() => setTyped(String(n + 1))} className={step}>
            +
          </button>
          {all && (
            <button type="button" disabled={n === max} onClick={() => setTyped(String(max))} className="min-h-11 min-w-11 rounded-xl px-3 font-semibold text-peach-600 ring-2 ring-peach-600 disabled:opacity-40">
              All
            </button>
          )}
        </div>
      )}
      <div className="flex gap-2">{children(ok ? n : null)}</div>
      {!ok && <p className="text-center text-sm text-bark/80">1 to {max.toLocaleString("en-US")}</p>}
    </div>
  );
}
