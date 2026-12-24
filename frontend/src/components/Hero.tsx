// SHELL-16: the picture that fills the top of a page, up behind the clock.

/**
 * A location banner: the whole picture, always below the status bar and the Dynamic Island, with its own colours carried
 * up behind them. What's above the picture is a soft copy of its top edge, mirrored, so nothing in it can be cut off.
 */
export function HeroBanner({ src, alt, badge }: { src: string; alt: string; badge?: string }) {
  const banner = (
    <div data-testid="location-banner" className={`relative overflow-hidden ${badge ? "" : "rounded-b-[1.75rem] shadow-sm"} bg-peach-100 pt-[env(safe-area-inset-top)]`}>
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
  if (!badge) return banner;
  // SHELL-21: the page curves up over the picture's foot, and rises into a round badge in the middle.
  return (
    <div className="relative">
      {banner}
      <div aria-hidden="true" data-testid="page-curve" className="absolute inset-x-0 -bottom-px z-10 h-4 rounded-t-[1.75rem] bg-cream">
        <svg viewBox="0 0 120 32" width={120} height={32} className="absolute bottom-full left-1/2 -mb-px -translate-x-1/2 fill-cream">
          <path d="M0 32 C20 32 24 26 29 17 C35 6 46 0 60 0 C74 0 85 6 91 17 C96 26 100 32 120 32 Z" />
        </svg>
        <img src={badge} alt="" width={40} height={40} className="absolute -top-[1.625rem] left-1/2 h-10 w-10 -translate-x-1/2" />
      </div>
    </div>
  );
}
