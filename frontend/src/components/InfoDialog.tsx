import { useEffect } from "react";

// The menu-info pop-up, docs/specs/006-player-page-menu-info.md. Closes with "Got it", a tap
// outside, or Escape.
export default function InfoDialog({ title, text, onClose }: { title: string; text: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      data-testid="dialog-backdrop"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-6"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="info-dialog-title"
        className="w-full max-w-sm rounded-2xl bg-white p-5 text-center text-bark shadow-xl"
      >
        <h2 id="info-dialog-title" className="text-xl font-bold text-peach-600">
          {title}
        </h2>
        <p className="mt-3">{text}</p>
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="mt-5 min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
