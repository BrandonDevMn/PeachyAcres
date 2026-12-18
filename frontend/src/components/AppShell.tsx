import { type ReactNode, useState } from "react";
import { characterIcon, monthIcon } from "../icons";
import { formatDate, spokenDate } from "../calendar";
import InfoDialog from "./InfoDialog";
import StatsRow from "./StatsRow";
import type { GameDate, PlayerStats } from "@shared/types";

// Top bar and scrolling content. The top bar and the bottom of the content pad themselves with
// the safe-area insets so nothing sits under the Dynamic Island or the home indicator.
// No bottom menu for now (spec 001, AC-16). On wide screens the game stays a phone-width column.

/** A menu screen's top bar, docs/specs/005-menus-crossroads.md and 006-player-page-menu-info.md. */
export interface MenuBar {
  name: string;
  /** The top-right icon; tapping it opens the info pop-up. `alt` names the picture. */
  icon: { src: string; label: string; alt: string };
  info: { title: string; text: string };
  player: { userName: string; iconId: string; stats?: PlayerStats; date?: GameDate };
  /** Tapping the top-left icon opens the player page. */
  onPlayer: () => void;
  /** Show the one-time "Tap to see your page" bubble (spec 015). */
  hint?: boolean;
}

export default function AppShell({ children, menu }: { children: ReactNode; menu?: MenuBar }) {
  const [infoOpen, setInfoOpen] = useState(false);
  // The shell is pinned to the web view's edges and never given its own height (spec 001, AC-14).
  return (
    <div className="fixed inset-0 mx-auto flex w-full max-w-[440px] flex-col bg-cream text-bark shadow-xl">
      <header className="bg-peach-600 pt-[env(safe-area-inset-top)] text-white">
        {menu ? (
          // Player icon left, small "Peachy Acres" above the menu name, menu icon right (specs
          // 005, 006). Back is a content row, not here. No version numbers (spec 009).
          <div className="flex min-h-14 items-center gap-2 px-2 py-1">
            <button
              type="button"
              aria-label="Open your page"
              onClick={menu.onPlayer}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg"
            >
              <img
                src={characterIcon(menu.player.iconId)}
                alt={menu.player.userName}
                width={40}
                height={40}
                className="h-10 w-10 shrink-0 rounded-lg bg-peach-100 shadow-md ring-2 ring-white"
              />
            </button>
            <div className="flex min-w-0 flex-1 flex-col items-center leading-tight">
              {menu.player.date ? (
                // Spec 019 rule 6: the player's own date in place of "Peachy Acres".
                <p data-testid="game-date" aria-label={spokenDate(menu.player.date)} className="flex items-center gap-1 text-xs font-semibold text-white/90">
                  <img src={monthIcon(menu.player.date.month)} alt="" width={16} height={16} className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap tabular-nums">{formatDate(menu.player.date)}</span>
                </p>
              ) : (
                <p className="text-xs text-white/80">Peachy Acres</p>
              )}
              <h1 key={menu.name} className="title-fade max-w-full truncate text-xl font-bold">{menu.name}</h1>
            </div>
            <button
              type="button"
              aria-label={menu.icon.label}
              onClick={() => setInfoOpen(true)}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg"
            >
              <img src={menu.icon.src} alt={menu.icon.alt} width={40} height={40} className="h-10 w-10 shrink-0 rounded-lg bg-peach-100 shadow-md ring-2 ring-white" />
            </button>
          </div>
        ) : null}
        {/* Spec 018: energy and health under the title, on menu screens only. */}
        {menu?.player.stats && <StatsRow stats={menu.player.stats} />}
        {menu ? null : (
          <div className="flex min-h-11 items-center justify-center gap-2 px-4">
            <h1 className="text-xl font-bold">Peachy Acres</h1>
          </div>
        )}
      </header>

      {menu && infoOpen && <InfoDialog title={menu.info.title} text={menu.info.text} onClose={() => setInfoOpen(false)} />}

      <main className="flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        {menu?.hint && (
          // Spec 015 rule 2: a bubble pointing up at your icon, in the page flow so it never covers
          // a row. Tapping it opens your page too.
          <button
            type="button"
            data-testid="your-page-hint"
            onClick={menu.onPlayer}
            className="hint-bubble relative -ml-2 -mt-1 mb-3 min-h-11 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-bark shadow-lg"
          >
            <span aria-hidden="true" className="absolute -top-1.5 left-4 h-3 w-3 rotate-45 bg-white" />
            Tap to see your page
          </button>
        )}
        {children}
      </main>
    </div>
  );
}
