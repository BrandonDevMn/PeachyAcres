import { type ReactNode, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { InHost, useNamedHost } from "../frame";

// One picture filling the whole screen, with a round button to open it and one to close it: the aquarium (AQUAUI-9)
// and the bonfire (FIREUI-4). Drawn at the end of the document, as pop-ups are (DS-10).

const round = "flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-bark shadow-md active:bg-peach-100 absolute";
const Glyph = ({ d }: { d: string }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

/** In the corner of the small picture. */
export function FullScreenButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" aria-label="Full screen" onClick={onClick} className={`${round} bottom-3 right-3`}>
      <Glyph d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
    </button>
  );
}

/** The close button, or Escape, goes back. */
export default function FullScreen({ label, onClose, closer: corner = true, whole = false, children }: { label: string; onClose: () => void; /** False when what fills it has its own way out (GOLF-17). */ closer?: boolean; /** LAYOUT-10: edge to edge, at the screen's own shape. */ whole?: boolean; children: ReactNode }) {
  const closer = useRef<HTMLButtonElement>(null);
  const host = useNamedHost(whole ? "whole" : "tall"); // LAYOUT-6, LAYOUT-10
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closer.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for as long as it's open
  }, []);
  return createPortal(
    <InHost.Provider value={whole ? "whole" : "tall"}>
    <div role="dialog" aria-modal="true" aria-label={label} className={`fixed inset-0 z-50 mx-auto ${whole ? "" : "max-w-[var(--strip,440px)]"}`}>
      {children}
      {corner && (
        <button ref={closer} type="button" aria-label="Close" onClick={onClose} className={`${round} right-4 top-[calc(var(--safe-top,env(safe-area-inset-top))+0.75rem)]`}>
          <Glyph d="M6 6l12 12M18 6L6 18" />
        </button>
      )}
    </div>
    </InHost.Provider>,
    host,
  );
}
