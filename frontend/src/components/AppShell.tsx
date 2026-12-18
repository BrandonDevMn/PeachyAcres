import type { ReactNode } from "react";
import { APP_VERSION } from "../version";

// Top bar and scrolling content. The top bar and the bottom of the content pad themselves with
// the safe-area insets so nothing sits under the Dynamic Island or the home indicator.
// No bottom menu for now (spec 001, AC-16). On wide screens the game stays a phone-width column.

/** A menu screen's top bar, docs/specs/005-menus-crossroads.md. */
export interface MenuBar {
  name: string;
  iconSrc: string;
  player: { userName: string; iconId: string };
}

export default function AppShell({ children, menu }: { children: ReactNode; menu?: MenuBar }) {
  // The shell is pinned to the web view's edges and never given its own height (spec 001, AC-14).
  return (
    <div className="fixed inset-0 mx-auto flex w-full max-w-[440px] flex-col bg-cream text-bark shadow-xl">
      <header className="bg-peach-600 pt-[env(safe-area-inset-top)] text-white">
        {menu ? (
          // Player icon left, small "Peachy Acres" above the menu name, menu icon right (spec 005).
          // No version here; the plain bar below keeps it.
          // Both icons are pictures, not buttons, for now.
          <div className="flex min-h-14 items-center gap-3 px-3 py-1.5">
            <img
              src={`/characters/${menu.player.iconId}.png`}
              alt={menu.player.userName}
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-lg ring-2 ring-white/80"
            />
            <div className="min-w-0 flex-1 text-center leading-tight">
              <p className="text-xs text-white/80">Peachy Acres</p>
              <h1 className="truncate text-xl font-bold">{menu.name}</h1>
            </div>
            <img src={menu.iconSrc} alt={menu.name} width={40} height={40} className="h-10 w-10 shrink-0 rounded-lg" />
          </div>
        ) : (
          <div className="flex min-h-11 items-center justify-center gap-2 px-4">
            <h1 className="text-xl font-bold">Peachy Acres</h1>
            <span className="text-xs text-white/80">v{APP_VERSION}</span>
          </div>
        )}
      </header>

      <main className="flex-1 overflow-y-auto overscroll-contain p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">{children}</main>
    </div>
  );
}
