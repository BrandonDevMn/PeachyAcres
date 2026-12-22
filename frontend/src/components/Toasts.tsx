import { useEffect } from "react";

// All app toasts share this presentation and queue through App. One shows at a time for two seconds;
// VoiceOver reads each toast once without moving page content.
export interface Toast {
  /** A picture for the toast (an item icon), if any. */
  icon?: string;
  text: string;
  /** Optional quantity, quality, or other short supporting detail. */
  detail?: string;
  /** ACT-4: several things at once: each one's picture and how many. Then `text` is only read aloud. */
  finds?: { icon: string; count: string }[];
}

/** How long a toast stays. */
export const TOAST_MS = 2000;

export default function Toasts({ toast, onDone }: { toast: (Toast & { id: number }) | null; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDone, TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast, onDone]);

  return (
    <div
      aria-live="polite"
      data-testid="toasts"
      className="pointer-events-none absolute inset-x-0 top-2 z-30 flex justify-center px-4"
    >
      {toast && (
        <p
          key={toast.id}
          data-testid="toast"
          className="toast-in flex min-w-56 items-center gap-3 rounded-2xl bg-card px-4 py-3 text-bark shadow-xl ring-1 ring-bark/10"
        >
          {toast.icon && <img src={toast.icon} alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-lg bg-peach-100" />}
          <span className={toast.finds ? "sr-only" : "min-w-0 flex-1 font-semibold"}>{toast.text}</span>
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
    </div>
  );
}
