import { useRef } from "react";
import Sheet from "./Sheet";

// A yes/no pop-up, used for "Delete everything?" (docs/specs/009-settings.md rule 3), shown as a
// sheet (spec 014). Cancel, a tap outside, or Escape all mean no.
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
  // Which way the sheet was closed decides what happens once it has slid away.
  const confirmed = useRef(false);

  return (
    <Sheet labelledBy="confirm-dialog-title" onClosed={() => (confirmed.current ? onConfirm() : onCancel())}>
      {(close) => (
        <>
          <h2 id="confirm-dialog-title" className="text-xl font-bold text-red-700">
            {title}
          </h2>
          <p className="mt-3">{text}</p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                confirmed.current = true;
                close();
              }}
              className="min-h-11 min-w-11 w-full rounded-xl bg-red-700 px-6 font-semibold text-white active:bg-red-600"
            >
              {confirmLabel}
            </button>
            <button
              type="button"
              onClick={close}
              autoFocus
              className="min-h-11 min-w-11 w-full rounded-xl border-2 border-peach-600 bg-white px-6 font-semibold text-peach-600"
            >
              {cancelLabel}
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
