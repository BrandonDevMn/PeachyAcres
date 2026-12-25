import { createContext, useContext, useState } from "react";
import { menuIcon } from "../icons";
import { titleOf } from "../library";
import ConfirmDialog from "./ConfirmDialog";

// The library icon, docs/ux/library.md LIBUI-6: anywhere in the game, a way to the page that explains it. A test checks
// that every `page` given to one is a real page (LIB-11).

/** Opens a library page by its id. The app provides it. */
export const LibraryContext = createContext<(id: string) => void>(() => {});

export default function LibraryIcon({ page }: { page: string }) {
  const open = useContext(LibraryContext);
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" data-library={page} aria-label={`Library: ${titleOf(page)}`} onClick={() => setAsking(true)} className="flex h-12 min-h-11 w-14 min-w-11 shrink-0 flex-col items-center justify-center rounded-xl border-2 border-peach-600 bg-card px-1 text-peach-600 shadow-sm active:bg-peach-100">
        <img src={menuIcon("library")} alt="" width={26} height={26} className="h-[26px] w-[26px]" />
        <span aria-hidden="true" className="text-[11px] font-semibold leading-tight">
          Library
        </span>
      </button>
      {asking && (
        <ConfirmDialog
          tone="normal"
          title="Open in library?"
          confirmLabel="Yes"
          cancelLabel="No"
          onConfirm={() => {
            setAsking(false);
            open(page);
          }}
          onCancel={() => setAsking(false)}
        />
      )}
    </>
  );
}
