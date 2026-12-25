import { useState } from "react";
import { menuIcon } from "../icons";
import type { Sum } from "../math";
import Sheet, { sheetBody, sheetList } from "./Sheet";

// MATH-1, MATH-2: the button beside Library, and its pop-up: the player's own sums on this page, now.
export default function MathButton({ sums }: { sums: () => Sum[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label="Math: your numbers here" aria-haspopup="dialog" onClick={() => setOpen(true)} className="flex h-12 min-h-11 w-14 min-w-11 shrink-0 flex-col items-center justify-center rounded-xl border-2 border-peach-600 bg-card px-1 text-peach-600 shadow-sm active:bg-peach-100">
        <img src={menuIcon("math")} alt="" width={26} height={26} className="h-[26px] w-[26px]" />
        <span aria-hidden="true" className="text-[11px] font-semibold leading-tight">
          Math
        </span>
      </button>
      {open && (
        <Sheet labelledBy="math-title" onClosed={() => setOpen(false)}>
          {(close) => (
            <div className={sheetBody}>
              <h2 id="math-title" className="text-center font-rounded text-xl font-bold">
                Your numbers now
              </h2>
              <div className={`${sheetList} gap-3`}>
                {sums().map((s) => (
                  <section key={s.title} aria-label={s.title} className="shrink-0 rounded-2xl bg-peach-100/60 p-3">
                    <h3 className="mb-1 font-rounded font-bold">{s.title}</h3>
                    <dl className="flex flex-col gap-1 text-sm">
                      {s.lines.map(([what, much], i) => (
                        <div key={i} className="flex justify-between gap-3">
                          <dt className="text-bark/80">{what}</dt>
                          <dd className="shrink-0 font-semibold tabular-nums">{much}</dd>
                        </div>
                      ))}
                      {s.total && (
                        <div className="mt-1 flex justify-between gap-3 border-t-2 border-peach-600/30 pt-1 text-base font-bold">
                          <dt>{s.total[0]}</dt>
                          <dd className="shrink-0 tabular-nums">{s.total[1]}</dd>
                        </div>
                      )}
                    </dl>
                    {s.note && <p className="mt-1 text-xs text-bark/70">{s.note}</p>}
                  </section>
                ))}
              </div>
              <button type="button" onClick={close} className="min-h-11 w-full shrink-0 rounded-xl px-6 font-semibold text-bark/70">
                Close
              </button>
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
