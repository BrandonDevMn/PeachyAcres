import { createPortal } from "react-dom";
import { useHost } from "../frame";
import { iconSrc } from "../icons";

/** SOLI-13: Hay There's hen flaps while a slow deal finishes. Nothing to tap: it goes by itself. */
export default function DealingPopup() {
  const host = useHost();
  return createPortal(
    <div data-testid="dealing" className="sheet-backdrop fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
      <div className="sheet-panel flex w-64 flex-col items-center gap-3 rounded-3xl bg-white p-6 text-center text-bark shadow-xl">
        <span aria-hidden="true" className="hen-hover relative block h-24 w-24">
          <img src={iconSrc("anim-hen-2")} alt="" className="hen-wing-down absolute inset-0 h-24 w-24" />
          <img src={iconSrc("anim-hen-1")} alt="" className="hen-wing-up absolute inset-0 h-24 w-24" />
        </span>
        <p role="status" className="font-semibold">
          Finding you a game that can be won…
        </p>
      </div>
    </div>,
    host,
  );
}
