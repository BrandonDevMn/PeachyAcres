import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { menuIcon } from "../icons";
import { pageFor, titleOf } from "../library";
import { lineText, pieces } from "../wiki/text";
import Sheet, { sheetBody, sheetList } from "./Sheet";

// How to play, on every game, docs/ux/library.md (LIBUI-11): a pop-up with the words of the game's library page.

/** Hay There hides the button while the hen flies: nobody could read then. */
let flying = false;
const hearing = new Set<() => void>();
const hear = (then: () => void) => {
  hearing.add(then);
  return () => void hearing.delete(then);
};
export function hideRules(hide: boolean): void {
  flying = hide;
  for (const then of hearing) then();
}

const plain = (text: string) => pieces(text, titleOf).map((p) => p.text).join("");

/** `clock` is the turn's, in a game that doesn't wait (ROOM-27). */
export function RulesPopup({ page, clock, onClosed }: { page: string; clock?: ReactNode; onClosed: () => void }) {
  const rules = pageFor(page, true)!;
  return (
    <Sheet labelledBy="rules-title" onClosed={onClosed} over>
      {(close) => (
        <div className={`${sheetBody} text-left`}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="rules-title" className="font-rounded text-xl font-bold text-peach-600">
              How to play {rules.title}
            </h2>
            {clock && <span className="shrink-0 font-bold">{clock}</span>}
          </div>
          <div tabIndex={0} data-testid="rules" className={sheetList}>
            {rules.parts.map((part, i) => (
              <section key={part.title ?? i} aria-label={part.title} className="flex flex-col gap-2 pb-2">
                {part.title && <h3 className="font-rounded text-lg font-bold">{part.title}</h3>}
                {part.lines?.map(lineText).map((line) => (
                  <p key={line} className="leading-relaxed">
                    {plain(line)}
                  </p>
                ))}
                {part.table && (
                  <table className="w-full text-left text-sm">
                    <thead className="text-bark/70">
                      <tr>
                        {part.table.head.map((h) => (
                          <th key={h} className="py-1 pr-2 font-semibold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {part.table.rows.map((row) => (
                        <tr key={row.join()} className="border-t border-bark/10">
                          {row.map((cell, n) => (
                            <td key={n} className="py-1 pr-2">
                              {plain(cell)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            ))}
          </div>
          <button type="button" onClick={close} className="min-h-12 w-full shrink-0 rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500">
            Got it
          </button>
        </div>
      )}
    </Sheet>
  );
}

const LOOKS = {
  /** In the Library button's place, and like it (LIBUI-9). */
  page: "flex h-12 min-h-11 w-14 min-w-11 shrink-0 flex-col items-center justify-center rounded-xl border-2 border-peach-600 bg-card px-1 text-peach-600 shadow-sm active:bg-peach-100",
  /** On a game that fills the screen, like its Leave. */
  game: "min-h-11 shrink-0 rounded-xl bg-card px-4 font-semibold text-peach-600 shadow-sm active:bg-peach-100",
  wide: "min-h-12 w-full rounded-xl border-2 border-peach-600 px-6 font-semibold text-peach-600",
};

export default function RulesButton({ page, look = "game", clock, onOpen }: { page: string; look?: keyof typeof LOOKS; clock?: ReactNode; onOpen?: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const hidden = useSyncExternalStore(hear, () => flying) && look === "page";
  useEffect(() => onOpen?.(open), [open]);
  return (
    <>
      <button type="button" data-library={page} onClick={() => setOpen(true)} className={`${LOOKS[look]} ${hidden ? "invisible" : ""}`}>
        {look === "page" ? (
          <>
            <img src={menuIcon("library")} alt="" width={26} height={26} className="h-[26px] w-[26px]" />
            <span className="text-[11px] font-semibold leading-tight">Rules</span>
          </>
        ) : (
          "Rules"
        )}
      </button>
      {open && <RulesPopup page={page} clock={clock} onClosed={() => setOpen(false)} />}
    </>
  );
}
