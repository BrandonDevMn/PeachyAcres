import type { ReactNode } from "react";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { PHONE_QUERY, isStandalone } from "../pwa/install";
import { useViewportInfo } from "../pwa/viewport";
import { APP_VERSION } from "../version";

// Top bar, scrolling content, and bottom menu. Both bars pad themselves with the safe-area
// insets so nothing sits under the Dynamic Island or the home indicator.
// On wide screens the game stays a phone-width column in the middle of the page.
// Menu entries beyond "Farm" come from later specs.
export default function AppShell({ children }: { children: ReactNode }) {
  const viewport = useViewportInfo();
  const isPhone = useMediaQuery(PHONE_QUERY);
  // iOS can report a window shorter than the screen in installed mode, which leaves a cream gap
  // under the menu (AC-14). On an installed phone the shell takes the larger of the two heights.
  const style = isPhone && isStandalone() ? { height: `${Math.max(viewport.inner, viewport.screen)}px` } : undefined;

  return (
    <div
      style={style}
      className="fixed inset-0 mx-auto flex w-full max-w-[440px] flex-col bg-cream text-bark shadow-xl"
    >
      <header className="bg-peach-600 pt-[env(safe-area-inset-top)] text-white">
        <div className="flex min-h-11 items-center justify-center gap-2 px-4">
          <h1 className="text-xl font-bold">Peachy Acres</h1>
          <span className="text-xs text-white/80">v{APP_VERSION}</span>
          {/* Temporary (AC-15): remove once the gap bug is confirmed fixed on the device. */}
          <span className="text-[10px] text-white/60">
            h{viewport.inner} s{viewport.screen} b{viewport.safeBottom}
          </span>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto overscroll-contain p-4">{children}</main>

      <nav
        aria-label="Main menu"
        className="border-t border-peach-100 bg-white pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="flex">
          <li className="flex-1">
            <button
              type="button"
              aria-current="page"
              className="flex min-h-11 min-w-11 w-full items-center justify-center text-base font-semibold text-peach-600"
            >
              Farm
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
