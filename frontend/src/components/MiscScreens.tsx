import { balance } from "@shared/balance";
import { useState } from "react";
import { readPhone, writePhone } from "../phoneStore";
import { randomBelow } from "../random";
import ConfirmDialog from "./ConfirmDialog";

// Dice and the Life Counter, docs/ux/misc.md. Both run on the phone: no server calls (MISC-1).

const M = balance.misc;
export const LIFE_KEY = "peachy-life";

/** MISC-2: tap a die and it rolls. */
export function DiceScreen() {
  const [roll, setRoll] = useState<{ sides: number; value: number; n: number } | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <div role="status" className="flex min-h-44 flex-col items-center justify-center rounded-2xl bg-card p-4 text-center shadow-sm">
        {roll ? (
          // A new key each roll, so the same number twice still shows it rolled.
          <div key={roll.n} data-testid="roll" className="screen-step">
            <p className="font-semibold text-bark/80">You rolled a d{roll.sides}</p>
            <p data-testid="roll-value" className="font-rounded text-8xl font-bold leading-tight text-peach-600 tabular-nums">
              {roll.value}
            </p>
          </div>
        ) : (
          <p className="font-semibold text-bark/80">Tap a die to roll it.</p>
        )}
      </div>
      <ul aria-label="Dice" className="grid grid-cols-4 gap-2">
        {M.dice.map((sides) => (
          <li key={sides} className="flex">
            <button
              type="button"
              aria-label={`Roll a d${sides}`}
              onClick={() => setRoll((last) => ({ sides, value: randomBelow(sides) + 1, n: (last?.n ?? 0) + 1 }))}
              className="h-16 min-w-11 flex-1 rounded-2xl bg-peach-600 text-xl font-bold text-white shadow-sm active:bg-peach-500"
            >
              d{sides}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** MISC-3, MISC-4: one life total, kept on the phone until Reset. */
export function LifeCounterScreen() {
  const [life, setLife] = useState(() => {
    const kept = readPhone<unknown>(LIFE_KEY);
    return Number.isInteger(kept) ? (kept as number) : M.lifeStart;
  });
  const [asking, setAsking] = useState(false);
  const change = (next: number) => {
    setLife(next);
    writePhone(LIFE_KEY, next);
  };
  const round = "h-24 min-w-11 flex-1 rounded-2xl bg-peach-600 text-5xl font-bold text-white shadow-sm active:bg-peach-500";
  return (
    <div className="flex flex-col gap-3">
      <div role="status" className="flex min-h-52 flex-col items-center justify-center rounded-2xl bg-card p-4 text-center shadow-sm">
        <p className="font-semibold text-bark/80">Life</p>
        <p data-testid="life" className="font-rounded text-9xl font-bold leading-tight text-peach-600 tabular-nums">
          {life < 0 ? `−${-life}` : life}
        </p>
      </div>
      <div className="flex gap-3">
        <button type="button" aria-label="Lose 1 life" onClick={() => change(life - 1)} className={round}>
          −
        </button>
        <button type="button" aria-label="Gain 1 life" onClick={() => change(life + 1)} className={round}>
          +
        </button>
      </div>
      <button
        type="button"
        disabled={life === M.lifeStart}
        onClick={() => setAsking(true)}
        className="min-h-11 w-full rounded-2xl border-2 border-peach-600 bg-white px-6 font-semibold text-peach-600 disabled:border-stone-300 disabled:text-stone-600"
      >
        Reset
      </button>
      {asking && (
        <ConfirmDialog
          title="Reset your life?"
          text={`It goes back to ${M.lifeStart}.`}
          confirmLabel="Reset"
          cancelLabel="Keep playing"
          onConfirm={() => {
            setAsking(false);
            change(M.lifeStart);
          }}
          onCancel={() => setAsking(false)}
        />
      )}
    </div>
  );
}
