import { type ReactNode, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useHost } from "../frame";

// The shared centered pop-up (docs/ux/design-system.md DS-10). Escape and a tap outside close it.
// It is drawn at the end of the document: a page's slide-in animation would pin it to the page.
// DS-21: never taller than the screen between the clock and the home bar. What's in it can scroll; a long list
// (`sheetBody` around it, `sheetList` on it) scrolls by itself, so the title and the buttons stay in view.

/** How long the closing slide runs before the sheet is removed. */
export const SHEET_CLOSE_MS = 250;

/** Around a pop-up with a long list. */
export const sheetBody = "flex min-h-0 flex-col gap-3";
/** The list itself: it gives way, and the padding keeps outlines from being cut off. */
export const sheetList = "-mx-1 flex min-h-0 flex-col gap-2 overflow-y-auto overscroll-contain p-1";

export default function Sheet({
  labelledBy,
  onClosed,
  stay = false,
  over = false,
  children,
}: {
  labelledBy: string;
  onClosed: () => void;
  /** DEX-6: a tap outside does nothing, for a pop-up that comes by itself while they're tapping. */
  stay?: boolean;
  /** Over a game that fills the screen (LIBUI-11). Escape then closes only this. */
  over?: boolean;
  /** Gets `close`, which plays the closing animation and then calls onClosed. */
  children: (close: () => void) => ReactNode;
}) {
  const [closing, setClosing] = useState(false);
  const host = useHost(over);

  const close = useCallback(() => setClosing(true), []);

  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(onClosed, SHEET_CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [closing, onClosed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (over) e.stopImmediatePropagation();
      close();
    };
    window.addEventListener("keydown", onKey, over);
    return () => window.removeEventListener("keydown", onKey, over);
  }, [close, over]);

  return createPortal(
    <div
      data-testid="dialog-backdrop"
      onClick={(e) => !stay && e.target === e.currentTarget && close()}
      className={`sheet-backdrop fixed inset-0 ${over ? "z-[60]" : "z-40"} flex items-center justify-center bg-black/40 px-4 pt-[calc(var(--safe-top,env(safe-area-inset-top))+0.75rem)] pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom))+0.75rem)] ${closing ? "closing" : ""}`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`sheet-panel flex max-h-full w-full max-w-sm flex-col overflow-y-auto overscroll-contain rounded-3xl bg-white p-5 text-center text-bark shadow-xl ${closing ? "closing" : ""}`}
      >
        {children(close)}
      </div>
    </div>,
    host,
  );
}
