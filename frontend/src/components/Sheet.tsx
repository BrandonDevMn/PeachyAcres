import { type ReactNode, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

// The shared centered pop-up (docs/ux/design-system.md DS-10). Escape and a tap outside close it.
// It is drawn at the end of the document: a page's slide-in animation would pin it to the page.

/** How long the closing slide runs before the sheet is removed. */
export const SHEET_CLOSE_MS = 250;

export default function Sheet({
  labelledBy,
  onClosed,
  children,
}: {
  labelledBy: string;
  onClosed: () => void;
  /** Gets `close`, which plays the closing animation and then calls onClosed. */
  children: (close: () => void) => ReactNode;
}) {
  const [closing, setClosing] = useState(false);

  const close = useCallback(() => setClosing(true), []);

  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(onClosed, SHEET_CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [closing, onClosed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  return createPortal(
    <div
      data-testid="dialog-backdrop"
      onClick={(e) => e.target === e.currentTarget && close()}
      className={`sheet-backdrop fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4 ${closing ? "closing" : ""}`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`sheet-panel w-full max-w-sm rounded-3xl bg-white p-5 text-center text-bark shadow-xl ${closing ? "closing" : ""}`}
      >
        {children(close)}
      </div>
    </div>,
    document.body,
  );
}
