import { useEffect } from "react";
import type { Looks } from "@shared/types";
import { createPortal } from "react-dom";
import { useHost } from "../frame";
import AvatarHead from "./AvatarHead";

// All app toasts share this presentation and queue through App. One shows at a time for two seconds;
// VoiceOver reads each toast once without moving page content.
export interface Toast {
  /** A picture for the toast (an item icon), if any. */
  icon?: string;
  /** Or somebody's: a level gained. */
  who?: Looks;
  text: string;
  /** Optional quantity, quality, or other short supporting detail. */
  detail?: string;
  /** BAG-10: what a shopkeeper says about it, under the text. */
  says?: string;
  /** ACT-4: several things at once: each one's picture and how many. Then `text` is only read aloud. */
  finds?: { icon: string; count: string }[];
}

/** How long a toast stays. */
export const TOAST_MS = 2000;
/** One with something said takes longer to read. Claude's pick. */
export const TOAST_SAYS_MS = 3500;

export default function Toasts({ toast, onDone }: { toast: (Toast & { id: number }) | null; onDone: () => void }) {
  const host = useHost();
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDone, toast.says ? TOAST_SAYS_MS : TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast, onDone]);

  // At the end of the document, over a pop-up and its dimmed page (DS-11): a sale's card stays open under its toast.
  return createPortal(
    <div
      aria-live="polite"
      data-testid="toasts"
      className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top,env(safe-area-inset-top))+0.5rem)] z-50 flex justify-center px-4"
    >
      {toast && (
        <p
          key={toast.id}
          data-testid="toast"
          className="toast-in flex min-w-56 items-center gap-3 rounded-2xl bg-card px-4 py-3 text-bark shadow-xl ring-1 ring-bark/10"
        >
          {toast.who && <AvatarHead {...toast.who} className="h-8 w-8 rounded-lg" />}
          {toast.icon && <img src={toast.icon} alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-lg bg-peach-100" />}
          <span className={toast.finds ? "sr-only" : "min-w-0 flex-1 font-semibold"}>
            {toast.text}
            {toast.says && <span className="block text-sm font-normal text-bark/80">{toast.says}</span>}
          </span>
          {toast.finds && (
            <span aria-hidden="true" className="flex flex-1 flex-wrap justify-center gap-x-3 gap-y-1">
              {toast.finds.map((f) => (
                <span key={f.icon} className="flex items-center gap-1 text-sm font-bold text-peach-600">
                  <img src={f.icon} alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-lg bg-peach-100" />
                  {f.count}
                </span>
              ))}
            </span>
          )}
          {toast.detail && <span className="shrink-0 text-sm font-bold text-peach-600">{toast.detail}</span>}
        </p>
      )}
    </div>,
    host,
  );
}
