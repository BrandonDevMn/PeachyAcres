import { useRef } from "react";
import Sheet from "./Sheet";

// A centered yes/no pop-up (DS-10). Cancel, a tap outside, or Escape all mean no.
export default function ConfirmDialog({
  title,
  text,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  tone = "danger",
  notes = [],
}: {
  title: string;
  /** Left out when the title is the whole question. */
  text?: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  tone?: "danger" | "normal";
  /** Extra lines under the text, such as docs/ux/sleep.md's sleep warnings. */
  notes?: readonly string[];
}) {
  const danger = tone === "danger";
  // Which way the pop-up was closed decides what happens once it has faded away.
  const confirmed = useRef(false);

  return (
    <Sheet labelledBy="confirm-dialog-title" onClosed={() => (confirmed.current ? onConfirm() : onCancel())}>
      {(close) => (
        <>
          <h2 id="confirm-dialog-title" className={`text-xl font-bold ${danger ? "text-red-700" : "text-peach-600"}`}>
            {title}
          </h2>
          {text && <p className="mt-3">{text}</p>}
          {notes.map((note) => (
            <p key={note} data-testid="confirm-note" className="mt-2 font-semibold text-peach-600">
              {note}
            </p>
          ))}
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                confirmed.current = true;
                close();
              }}
              className={`min-h-11 min-w-11 w-full rounded-xl px-6 font-semibold text-white ${danger ? "bg-red-700 active:bg-red-600" : "bg-peach-600 active:bg-peach-500"}`}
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
