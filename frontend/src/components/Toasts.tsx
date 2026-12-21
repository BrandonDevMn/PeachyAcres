import { useEffect } from "react";

// Small "+1 Strawberry" notes, docs/ux/design-system.md DS-11. One shows at a time,
// dropping in at the top of the content, under the HUD, for about 2 seconds (docs/ux/design-system.md). The region is always there and
// polite, so VoiceOver reads each one once.

export interface Toast {
  /** A picture for the toast (an item icon), if any. */
  icon?: string;
  text: string;\n  /** Optional quantity, quality, or other short supporting detail. */\n  detail?: string;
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
        <p key={toast.id} data-testid="toast" className="toast-in flex min-w-56 items-center gap-3 rounded-2xl bg-card px-4 py-3 text-bark shadow-xl ring-1 ring-bark/10">
          {toast.icon && <img src={toast.icon} alt="" width={24} height={24} className="h-6 w-6" />}
          {toast.text}
        </p>
      )}
    </div>
  );
}
