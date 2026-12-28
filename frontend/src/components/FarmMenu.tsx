import { scaleOf } from "../frame";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import type { LauncherSection, LauncherTile } from "./AppShell";

// The launcher, named The Crossroads, docs/ux/app-shell.md (SHELL-14, SHELL-18, SHELL-19): a sheet with every place in the game that
// slides up over the page. It stays drawn while closed (hidden and out of reach), so its pictures are ready.

/** How far down a drag on the sheet's top closes it, in points. */
export const DRAG_CLOSES = 90;

/** SHELL-19: the places whose name, section or little text has what's typed. */
export function searchPlaces(sections: readonly LauncherSection[], typed: string): LauncherTile[] {
  const words = typed.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return sections.flatMap(({ title, tiles }) => tiles.filter((t) => {
    const all = `${t.label} ${t.ariaLabel ?? ""} ${t.tagline ?? ""} ${title}`.toLowerCase();
    return words.every((w) => all.includes(w));
  }));
}

export default function FarmMenu({ open, sections, recent, onClose }: {
  open: boolean;
  sections: LauncherSection[];
  /** SHELL-18: the ids of the last places opened, newest first. */
  recent: readonly string[];
  onClose: () => void;
}) {
  // Null: not searching.
  const [typed, setTyped] = useState<string | null>(null);
  const [dragged, setDragged] = useState(0);
  const from = useRef<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      if (list.current) list.current.scrollTop = 0;
    } else {
      setTyped(null);
      setDragged(0);
      box.current?.blur();
    }
  }, [open]);

  const all = sections.flatMap((s) => s.tiles);
  const lately = recent.flatMap((id) => all.find((t) => t.id === id) ?? []);
  const found = typed?.trim() ? searchPlaces(sections, typed) : null;

  const tile = (t: LauncherTile, card = false) => (
    <li key={t.id} className="flex">
      <button
        type="button"
        aria-label={t.ariaLabel ?? t.label}
        onClick={() => {
          onClose();
          t.onClick();
        }}
        className={`flex min-h-11 min-w-11 w-full flex-col items-center gap-1 rounded-2xl px-0.5 text-center active:scale-[0.98] active:bg-peach-100 ${card ? "bg-peach-100/70 py-2.5 shadow-sm" : "py-1"}`}
      >
        <img src={t.iconSrc} alt="" width={56} height={56} className={`rounded-xl bg-peach-100 ${card ? "h-12 w-12" : "h-14 w-14"}`} />
        <span className="line-clamp-2 text-xs font-semibold leading-tight">{t.label}</span>
      </button>
    </li>
  );
  const grid = (tiles: LauncherTile[], card = false) => <ul className="grid grid-cols-4 gap-x-2 gap-y-3">{tiles.map((t) => tile(t, card))}</ul>;

  const drop = () => {
    if (from.current === null) return;
    from.current = null;
    if (dragged > DRAG_CLOSES) onClose();
    else setDragged(0);
  };
  const drag = {
    onPointerDown: (e: PointerEvent) => {
      from.current = e.clientY;
    },
    onPointerMove: (e: PointerEvent) => {
      if (from.current === null) return;
      const down = Math.max(0, (e.clientY - from.current) / scaleOf(e.currentTarget));
      setDragged(down);
      if (down <= 4) return;
      try {
        // Held on to only once it's a drag, so a tap on Search is still a tap.
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // The finger is already up: nothing to hold.
      }
    },
    onPointerUp: drop,
    onPointerCancel: () => {
      from.current = null;
      setDragged(0);
    },
  };

  return (
    <div aria-hidden={!open} inert={!open} data-testid="launcher" className={`absolute inset-0 z-30 overflow-hidden ${open ? "" : "pointer-events-none"}`}>
      <div data-testid="menu-backdrop" onClick={onClose} className={`launcher-fade absolute inset-0 bg-black/50 ${open ? "opacity-100" : "opacity-0"}`} />
      <div
        role="dialog"
        aria-label="The Crossroads"
        style={open && dragged > 0 ? { transform: `translateY(${dragged}px)`, transition: "none" } : undefined}
        className={`menu-sheet absolute inset-x-0 bottom-0 top-[calc(var(--safe-top,env(safe-area-inset-top))+3rem)] flex flex-col rounded-t-[2rem] bg-cream shadow-xl ring-1 ring-peach-600/30 ${open ? "menu-sheet-open" : ""}`}
      >
        <div data-testid="menu-top" className="shrink-0 touch-none px-5 pb-3 pt-2" {...drag}>
          <div aria-hidden="true" className="mx-auto mb-2 h-1.5 w-14 rounded-full bg-peach-600/50" />
          <div className="flex min-h-11 items-center gap-3">
            {typed === null ? (
              <h2 className="min-w-0 flex-1 font-rounded text-3xl font-bold">The Crossroads</h2>
            ) : (
              <input
                ref={box}
                autoFocus
                type="text"
                aria-label="Search The Crossroads"
                placeholder="Find a place"
                autoComplete="off"
                autoCorrect="off"
                enterKeyHint="search"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                className="min-h-11 min-w-0 flex-1 rounded-xl border-2 border-peach-600/40 bg-card px-3"
              />
            )}
            <button
              type="button"
              aria-label={typed === null ? "Search" : "Stop searching"}
              onClick={() => setTyped(typed === null ? "" : null)}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-peach-100 ring-1 ring-peach-600/30"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
                {typed === null ? <path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5 20 20" /> : <path d="M6 6l12 12M18 6 6 18" />}
              </svg>
            </button>
          </div>
        </div>
        <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[calc(max(0.5rem,env(safe-area-inset-bottom))+5.25rem)]">
          {found ? (
            <section aria-label="Found">{found.length ? grid(found) : <p role="status" className="pt-4 text-center text-bark/70">Nothing called that.</p>}</section>
          ) : (
            [...(lately.length ? [{ title: "Recent", tiles: lately }] : []), ...sections].map((section) => (
              <section key={section.title} aria-label={section.title} className="pb-5">
                <div className="flex items-center gap-3 pb-3">
                  <h3 className="font-rounded text-xl font-bold">{section.title}</h3>
                  <span aria-hidden="true" className="h-0.5 flex-1 rounded-full bg-peach-600/25" />
                </div>
                {grid(section.tiles, section.title === "Recent")}
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
