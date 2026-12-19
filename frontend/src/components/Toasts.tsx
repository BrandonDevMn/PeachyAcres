import { useEffect } from "react";

// Small "+1 Strawberry" notes, docs/specs/032-ux-play-screens.md rule 11. One shows at a time,
// rising from the bottom of the content for about 2 seconds. The region is always there and
// polite, so VoiceOver reads each one once.

export interface Toast {
  /** A picture for the toast (an item icon), if any. */
  icon?: string;
  text: string;
}

/** How long a toast stays. */
export const TOAST_MS = 2000;

export default function Toasts({
  toast,
  onDone,
  low = false,
}: {
  toast: (Toast & { id: number }) | null;
  onDone: () => void;
  /** No tab bar on this page (the pond, the tunnel): sit nearer the bottom. */
  low?: boolean;
}) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDone, TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast, onDone]);

  return (
    <div
      aria-live="polite"
      data-testid="toasts"
      className={`pointer-events-none absolute inset-x-0 flex justify-center px-4 ${low ? "bottom-[calc(env(safe-area-inset-bottom)+0.75rem)]" : "bottom-[calc(env(safe-area-inset-bottom)+5rem)]"}`}
    >
      {toast && (
        <p key={toast.id} data-testid="toast" className="toast-in flex items-center gap-2 rounded-full bg-bark px-4 py-2 font-semibold text-cream shadow-lg">
          {toast.icon && <img src={toast.icon} alt="" width={24} height={24} className="h-6 w-6" />}
          {toast.text}
        </p>
      )}
    </div>
  );
}
