import { type ReactNode, useCallback, useEffect, useState } from "react";

// An iOS-style sheet (docs/ux/design-system.md DS-10): slides up from the bottom over a fading backdrop, and
// slides down before it goes away. Escape and a tap outside close it, like the old pop-ups.

/** How long the closing slide runs before the sheet is removed. */
export const SHEET_CLOSE_MS = 250;

export default function Sheet({
  labelledBy,
  onClosed,
  children,
}: {
  labelledBy: string;
  onClosed: () => void;
  /** Gets `close`, which plays the closing slide and then calls onClosed. */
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

  return (
    <div
      data-testid="dialog-backdrop"
      onClick={(e) => e.target === e.currentTarget && close()}
      className={`sheet-backdrop fixed inset-0 z-40 flex items-end justify-center bg-black/40 ${closing ? "closing" : ""}`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`sheet-panel w-full max-w-[440px] rounded-t-3xl bg-white px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] text-center text-bark shadow-xl ${closing ? "closing" : ""}`}
      >
        {children(close)}
      </div>
    </div>
  );
}
