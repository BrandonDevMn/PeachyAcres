import { type ReactNode, createContext, useContext } from "react";
import { createPortal } from "react-dom";

// SHELL-16: the picture that fills the top of a page, up behind the clock.

/** Where a page's own picture goes (an activity stage, ACT-1): undefined outside the game's frame, null until it's drawn. */
export const HeroSlot = createContext<HTMLElement | null | undefined>(undefined);

/** Puts a page's own picture at the very top, above its title. On its own (tests) it stays where it is. */
export function Hero({ children }: { children: ReactNode }) {
  const slot = useContext(HeroSlot);
  if (slot === undefined) return <>{children}</>;
  return slot && createPortal(children, slot);
}

/**
 * A location banner: the whole picture, always below the status bar and the Dynamic Island, with its own colours carried
 * up behind them. What's above the picture is a soft copy of its top edge, mirrored, so nothing in it can be cut off.
 */
export function HeroBanner({ src, alt }: { src: string; alt: string }) {
  return (
    <div data-testid="location-banner" className="relative overflow-hidden rounded-b-[1.75rem] bg-peach-100 pt-[env(safe-area-inset-top)] shadow-sm">
      {/* Keyed by its picture: a reused <img> keeps showing the last page's until the new one loads. */}
      <img key={src} decoding="sync" src={src} alt={alt} width={1320} height={440} className="hero-art relative z-10 block aspect-[3/1] w-full object-cover" />
      <div aria-hidden="true" data-testid="hero-blend" className="absolute inset-x-0 top-0 h-[calc(env(safe-area-inset-top)+0.875rem)] overflow-hidden">
        <div className="absolute inset-x-0 top-[env(safe-area-inset-top)] blur-[7px] saturate-150">
          <img key={src} src={src} alt="" width={1320} height={440} className="absolute inset-x-0 bottom-full aspect-[3/1] w-full -scale-y-100 object-cover" />
          <img src={src} alt="" width={1320} height={440} className="block aspect-[3/1] w-full object-cover" />
        </div>
      </div>
    </div>
  );
}
