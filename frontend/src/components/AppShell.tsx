import { type ReactNode, useState } from "react";
import InfoDialog from "./InfoDialog";
import { APP_VERSION } from "../version";

// Top bar and scrolling content. The top bar and the bottom of the content pad themselves with
// the safe-area insets so nothing sits under the Dynamic Island or the home indicator.
// No bottom menu for now (spec 001, AC-16). On wide screens the game stays a phone-width column.

/** A menu screen's top bar, docs/specs/005-menus-crossroads.md and 006-player-page-menu-info.md. */
export interface MenuBar {
  name: string;
  /** Small line above the name: plain text, or a back button. */
  above: string | { label: string; ariaLabel: string; onClick: () => void };
  /** The top-right icon; tapping it opens the info pop-up. */
  icon: { src: string; label: string };
  info: { title: string; text: string };
  player: { userName: string; iconId: string };
  /** Tapping the top-left icon opens the player page. */
  onPlayer: () => void;
}

export default function AppShell({ children, menu }: { children: ReactNode; menu?: MenuBar }) {
  const [infoOpen, setInfoOpen] = useState(false);
  // The shell is pinned to the web view's edges and never given its own height (spec 001, AC-14).
  return (
    <div className="fixed inset-0 mx-auto flex w-full max-w-[440px] flex-col bg-cream text-bark shadow-xl">
      <header className="bg-peach-600 pt-[env(safe-area-inset-top)] text-white">
        {menu ? (
          // Player icon left, a small line above the menu name, menu icon right (specs 005, 006).
          // No version here; the plain bar below keeps it.
          <div className="flex min-h-14 items-center gap-2 px-2 py-1">
            <button
              type="button"
              aria-label="Open your page"
              onClick={menu.onPlayer}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg"
            >
              <img
                src={`/characters/${menu.player.iconId}.png`}
                alt={menu.player.userName}
                width={40}
                height={40}
                className="h-10 w-10 shrink-0 rounded-lg ring-2 ring-white/80"
              />
            </button>
            <div className="flex min-w-0 flex-1 flex-col items-center leading-tight">
              {typeof menu.above === "string" ? (
                <p className="text-xs text-white/80">{menu.above}</p>
              ) : (
                <button
                  type="button"
                  aria-label={menu.above.ariaLabel}
                  onClick={menu.above.onClick}
                  className="-my-3 min-h-11 min-w-11 px-2 text-xs font-semibold text-white/90 underline-offset-2 active:underline"
                >
                  {menu.above.label}
                </button>
              )}
              <h1 className="max-w-full truncate text-xl font-bold">{menu.name}</h1>
            </div>
            <button
              type="button"
              aria-label={menu.icon.label}
              onClick={() => setInfoOpen(true)}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg"
            >
              <img src={menu.icon.src} alt={menu.name} width={40} height={40} className="h-10 w-10 shrink-0 rounded-lg" />
            </button>
          </div>
        ) : (
          <div className="flex min-h-11 items-center justify-center gap-2 px-4">
            <h1 className="text-xl font-bold">Peachy Acres</h1>
            <span className="text-xs text-white/80">v{APP_VERSION}</span>
          </div>
        )}
      </header>

      {menu && infoOpen && <InfoDialog title={menu.info.title} text={menu.info.text} onClose={() => setInfoOpen(false)} />}

      <main className="flex-1 overflow-y-auto overscroll-contain p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">{children}</main>
    </div>
  );
}
