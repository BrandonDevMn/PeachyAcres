import type { ReactNode } from "react";
import { useViewportInfo } from "../pwa/viewport";
import { APP_VERSION } from "../version";

// Top bar and scrolling content. The top bar and the bottom of the content pad themselves with
// the safe-area insets so nothing sits under the Dynamic Island or the home indicator.
// No bottom menu for now (AC-16): removed while the iOS bottom gap is unsolved.
// On wide screens the game stays a phone-width column in the middle of the page.
export default function AppShell({ children }: { children: ReactNode }) {
  const viewport = useViewportInfo();
  // The shell is pinned to the web view's edges and never given its own height (AC-14). In the
  // installed app iOS ends the web view above the screen bottom; a taller shell gets cut off.

  return (
    <div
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

      <main className="flex-1 overflow-y-auto overscroll-contain p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">{children}</main>

    </div>
  );
}
