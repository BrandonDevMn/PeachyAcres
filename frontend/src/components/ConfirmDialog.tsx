import { useEffect } from "react";

// A yes/no pop-up, used for "Delete everything?" (docs/specs/009-settings.md rule 3). Cancel,
// a tap outside, or Escape all mean no.
export default function ConfirmDialog({
  title,
  text,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      data-testid="dialog-backdrop"
      onClick={(e) => e.target === e.currentTarget && onCancel()}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-6"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="w-full max-w-sm rounded-2xl bg-white p-5 text-center text-bark shadow-xl"
      >
        <h2 id="confirm-dialog-title" className="text-xl font-bold text-red-700">
          {title}
        </h2>
        <p className="mt-3">{text}</p>
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-11 min-w-11 w-full rounded-xl bg-red-700 px-6 font-semibold text-white active:bg-red-600"
          >
            {confirmLabel}
          </button>
          <button
            type="button"
            onClick={onCancel}
            autoFocus
            className="min-h-11 min-w-11 w-full rounded-xl border-2 border-peach-600 bg-white px-6 font-semibold text-peach-600"
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
