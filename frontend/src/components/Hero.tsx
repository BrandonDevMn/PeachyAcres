import type { ReactNode } from "react";

// SHELL-16: the picture that fills the top of a page, up behind the clock.

/**
 * A location banner: the whole picture, always below the status bar and the Dynamic Island, with its own colours carried
 * up behind them. What's above the picture is a soft copy of its top edge, mirrored, so nothing in it can be cut off.
 */
export function HeroBanner({ src, alt, curved = false, children }: { src: string; alt: string; curved?: boolean; /** Who and what is in the picture: AVATAR-23, AVATAR-24. */ children?: ReactNode }) {
  const banner = (
    <div data-testid="location-banner" className={`relative overflow-hidden ${curved ? "" : "rounded-b-[1.75rem] shadow-sm"} bg-peach-100 pt-[var(--safe-top,env(safe-area-inset-top))]`}>
      {/* Keyed by its picture: a reused <img> keeps showing the last page's until the new one loads. */}
      <img key={src} decoding="sync" src={src} alt={alt} width={1320} height={440} className="hero-art relative z-10 block aspect-[3/1] w-full object-cover" />
      {children && <div className="absolute inset-x-0 bottom-0 z-20 aspect-[3/1]">{children}</div>}
      <div aria-hidden="true" data-testid="hero-blend" className="absolute inset-x-0 top-0 h-[calc(var(--safe-top,env(safe-area-inset-top))+0.875rem)] overflow-hidden">
        <div className="absolute inset-x-0 top-[var(--safe-top,env(safe-area-inset-top))] blur-[7px] saturate-150">
          <img key={src} src={src} alt="" width={1320} height={440} className="absolute inset-x-0 bottom-full aspect-[3/1] w-full -scale-y-100 object-cover" />
          <img src={src} alt="" width={1320} height={440} className="block aspect-[3/1] w-full object-cover" />
        </div>
      </div>
    </div>
  );
  if (!curved) return banner;
  // SHELL-21: the page curves up over the picture's foot.
  return (
    <div className="relative">
      {banner}
      <div aria-hidden="true" data-testid="page-curve" className="absolute inset-x-0 -bottom-px z-10 h-4 rounded-t-[1.75rem] bg-cream" />
    </div>
  );
}
