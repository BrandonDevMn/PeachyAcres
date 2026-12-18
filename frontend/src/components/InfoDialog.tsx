import Sheet from "./Sheet";

// The menu-info pop-up, docs/specs/006-player-page-menu-info.md, shown as a sheet (spec 014).
// Closes with "Got it", a tap outside, or Escape.
export default function InfoDialog({ title, text, onClose }: { title: string; text: string; onClose: () => void }) {
  return (
    <Sheet labelledBy="info-dialog-title" onClosed={onClose}>
      {(close) => (
        <>
          <h2 id="info-dialog-title" className="text-xl font-bold text-peach-600">
            {title}
          </h2>
          <p className="mt-3">{text}</p>
          <button
            type="button"
            onClick={close}
            autoFocus
            className="mt-5 min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500"
          >
            Got it
          </button>
        </>
      )}
    </Sheet>
  );
}
