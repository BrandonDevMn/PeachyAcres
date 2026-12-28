import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BANNER_FOCUS, FARM_MENU_PICTURE, itemIcon, monthIcon, statIcon } from "../icons";
import { MONTH_NAMES, spokenDate } from "../calendar";
import type { GameDate, PlayerStats, Stat } from "@shared/types";
import { useView } from "../frame";
import FarmMenu from "./FarmMenu";
import { HeroBanner } from "./Hero";
import type { Sum } from "../math";
import LibraryIcon from "./LibraryIcon";
import RulesButton from "./Rules";
import MathButton from "./MathButton";

// The game's frame, docs/ux/app-shell.md: a one-row top bar (Back on deep pages, the name), the
// content, and a footer (energy, health, the launcher button, Peachies and the level, the date). The launcher
// (FarmMenu) slides up over the page, behind the footer. The top pads itself with the safe area (a terracotta strip,
// so the iPhone's white status bar stays readable) and the footer with the home indicator's. In the horizontal
// layout (docs/ux/layouts.md LAYOUT-5) the picture, the stats and the button are a panel on the left of the same page.

/** One tile of the launcher (SHELL-14). */
export interface LauncherTile {
  id: string;
  label: string;
  /** What a Town place is (TOWN-1): search finds it (SHELL-19). */
  tagline?: string;
  /** What VoiceOver reads, if not the label. */
  ariaLabel?: string;
  iconSrc: string;
  onClick: () => void;
}

/** One section of the launcher, under its heading. */
export interface LauncherSection {
  title: string;
  tiles: LauncherTile[];
}

/** A game page's frame. */
export interface MenuBar {
  /** Where you are. */
  name: string;
  /** SHELL-16: the picture that establishes this page as a place. */
  bannerSrc?: string;
  /** Empty for decorative artwork whose page title already supplies the meaning. */
  bannerAlt?: string;
  /** Scene art fills the banner; existing icon art is centred until that place has a scene. */
  bannerFit?: "cover" | "contain";
  /** SHELL-21: the page curves up over its picture. */
  curved?: boolean;
  /** SHELL-4: the page stops above the bar, for games played low on the screen. */
  solidBar?: boolean;
  /** OFF-1: no bar with stats and the launcher: with no connection there is no farm to show. */
  noBar?: boolean;
  /** AVATAR-23, AVATAR-24: who and what is in the picture. */
  inBanner?: ReactNode;
  /** SHELL-22: the page fills the screen and never scrolls; what's in it takes the room there is. */
  still?: boolean;
  player: {
    stats?: PlayerStats;
    date?: GameDate;
    /** docs/design/player.md: the character level ("Lv 3" in the footer). */
    level?: number;
  };
  /** Peachies in the backpack, once it has loaded. */
  gold?: number | null;
  /** SHELL-6: Back to the parent page, on deep pages only. */
  back?: { ariaLabel: string; onClick: () => void };
  /** LIBUI-7: the library page that explains this one, for the button on the right of the name. */
  library?: string | null;
  /** LIBUI-11: it's a game, so its rules open here instead. */
  rules?: boolean;
  /** MATH-1: the player's own sums on this page, for the button beside Library. */
  math?: () => Sum[];
  /** SHELL-4, SHELL-14: the launcher and its button. */
  launcher?: LauncherSection[];
  /** SHELL-4: the tile picture of the page they're on, for the closed launcher's button. */
  hereSrc?: string;
  /** SHELL-18: the ids of the last places opened, newest first. */
  recent?: readonly string[];
  /** SHELL-9: each page keeps its own scroll position. */
  scrollKey?: string;
}

/** SHELL-4: Peachies in the footer: "259", "5,298", and from 10,000 "12.3k", never rounded up. VoiceOver reads them all. */
export function shortGold(gold: number): string {
  if (gold < 10_000) return gold.toLocaleString("en-US");
  const [size, unit] = gold < 1_000_000 ? [1_000, "k"] : [1_000_000, "m"];
  return `${Math.floor((gold / size) * 10) / 10}${unit}`;
}

/** The short date in the footer: "Spring 11". */
export function shortDate({ month, day }: GameDate): string {
  return `${MONTH_NAMES[month]} ${day}`;
}

/** SHELL-4: energy in the footer: "940", and from 1,000 "1.1k", never rounded up. */
export const shortStat = (n: number): string => (n < 1000 ? String(n) : `${Math.floor(n / 100) / 10}k`);

/** SHELL-4: one of the bar's four spots: a picture and a number over a small line. Equal, unless a long date needs more. */
const spot = "flex min-w-fit flex-1 basis-0 flex-col items-center justify-center whitespace-nowrap";
const spotTop = "flex items-center gap-0.5 text-xs font-bold leading-4 tabular-nums min-[400px]:text-[13px] min-[430px]:gap-1 min-[430px]:text-sm";
const spotUnder = "text-[11px] font-medium leading-3.5 tabular-nums text-bark/70";

function FooterStat({ kind, label, stat }: { kind: "energy" | "health"; label: string; stat: Stat }) {
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={stat.max}
      aria-valuenow={stat.current}
      aria-valuetext={`${stat.current} of ${stat.max}`}
      className={spot}
    >
      <span className={spotTop}>
        <img src={statIcon(kind)} alt="" width={14} height={14} className="h-3.5 w-3.5 shrink-0" />
        <span>{shortStat(stat.current)}</span>
      </span>
      {/* How full, in place of the maximum: as tall as the words under the other two, so all four line up. */}
      <span className="flex h-3.5 w-full items-center justify-center">
        <span data-testid={`${kind}-bar`} className="h-1 w-11 overflow-hidden rounded-full bg-bark/15">
          <span className={`block h-full rounded-full ${kind === "energy" ? "bg-energy" : "bg-orchard"}`} style={{ width: `${stat.max > 0 ? Math.min(100, (stat.current / stat.max) * 100) : 0}%` }} />
        </span>
      </span>
    </span>
  );
}

const iconButton = "flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-peach-600 active:bg-peach-100";

export default function AppShell({
  children,
  menu,
  overlay,
  bare = false,
}: {
  children: ReactNode;
  menu?: MenuBar;
  /** docs/ux/design-system.md: floats over the top of the content, under the top bar (the toasts). */
  overlay?: ReactNode;
  /** docs/ux/design-system.md: no small title (the welcome has its own wordmark). */
  bare?: boolean;
}) {
  const view = useView();
  /** LAYOUT-5: the page's picture stands on its left. */
  const beside = view.layout === "horizontal" && !!menu;
  const [launcherOpen, setLauncherOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const behindRef = useRef<HTMLDivElement>(null);
  // SHELL-20: the title has scrolled away, so the small one shows.
  const [titleGone, setTitleGone] = useState(false);
  /** SHELL-16: a picture fills the top of the page, behind the clock. */
  const hero = !!menu?.bannerSrc && menu.bannerFit === "cover";

  /** SHELL-16, SHELL-20: how much of the solid strip shows, and which title, for how far down the page is. */
  const settle = () => {
    const main = mainRef.current!;
    const strip = stripRef.current;
    if (!strip) return;
    const safe = strip.offsetHeight;
    // Only while the picture still covers it: further down it would show between the rows.
    behindRef.current?.classList.toggle("invisible", main.scrollTop > 20);
    if (hero && !beside) {
      // Nothing for the first part of the picture, then more and more, and solid just as the picture is gone.
      const gone = Math.max(1, (heroRef.current?.offsetHeight ?? 0) - safe);
      strip.style.opacity = `${Math.min(1, Math.max(0, (main.scrollTop / gone - 0.35) / 0.65))}`;
    } else strip.style.opacity = "";
    const title = titleRef.current;
    setTitleGone(!!title && main.scrollTop > 0 && title.getBoundingClientRect().bottom <= strip.getBoundingClientRect().bottom + 16);
  };
  const scrolls = useRef(new Map<string, number>());
  const shownKey = useRef<string | undefined>(undefined);

  // Leaving a page remembers how far down it was; coming back puts it there again.
  useLayoutEffect(() => {
    const main = mainRef.current!;
    const key = menu?.scrollKey;
    if (shownKey.current === key) return;
    shownKey.current = key;
    main.scrollTop = key ? (scrolls.current.get(key) ?? 0) : 0;
    settle();
  });
  const onScroll = () => {
    settle();
    if (menu?.scrollKey) scrolls.current.set(menu.scrollKey, mainRef.current!.scrollTop);
  };

  const launcher = menu?.launcher;
  const isOpen = launcherOpen && !!launcher;

  // SHELL-14: Escape closes the launcher.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setLauncherOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  const stats = menu?.player.stats;
  const date = menu?.player.date;
  const gold = menu?.gold;

  const energyStat = stats && <FooterStat kind="energy" label="Energy" stat={stats.energy} />;
  const healthStat = stats && <FooterStat kind="health" label="Health" stat={stats.health} />;
  // The level stays while the Peachies load.
  const goldStat = ((gold !== undefined && gold !== null) || menu?.player.level !== undefined) && (
    <span className={spot}>
      {gold !== undefined && gold !== null && (
        <span data-testid="hud-gold" aria-label={`${gold} gold`} className={spotTop}>
          <img src={itemIcon("gold")} alt="" width={14} height={14} className="h-3.5 w-3.5 shrink-0" />
          <span>{shortGold(gold)}</span>
        </span>
      )}
      {menu?.player.level !== undefined && (
        <span data-testid="footer-level" aria-label={`Level ${menu.player.level}`} className={spotUnder}>
          Lv {menu.player.level}
        </span>
      )}
    </span>
  );
  const dateStat = date && (
    <span data-testid="game-date" aria-label={spokenDate(date)} className={spot}>
      <span className={spotTop}>
        <img src={monthIcon(date.month)} alt="" width={14} height={14} className="h-3.5 w-3.5 shrink-0" />
        <span>{shortDate(date)}</span>
      </span>
      <span className={spotUnder}>Year {date.year}</span>
    </span>
  );
  /** Two equal spots on each side of the button. */
  const side = "flex min-w-0 items-center gap-1";

  const backButton = menu?.back && (
    <button type="button" aria-label={menu.back.ariaLabel} onClick={menu.back.onClick} className={`${iconButton} gap-0.5 px-2 font-semibold`}>
      <span aria-hidden="true" className="text-2xl leading-none">
        ‹
      </span>
      <span>Back</span>
    </button>
  );

  const helpButtons = (
    <div className={`flex shrink-0 items-center justify-end gap-1 ${menu?.math ? "" : "w-20"}`}>
      {menu?.math && <MathButton sums={menu.math} />}
      {menu?.library && (menu.rules ? <RulesButton look="page" page={menu.library} /> : <LibraryIcon page={menu.library} />)}
    </div>
  );
  // MATH-1: with two buttons on the right and no Back, the name takes the room on the left, so a long one still fits.
  const backSpot = (menu?.back || !menu?.math) && <div className="flex w-20 shrink-0 items-center">{backButton}</div>;

  const pageHeader = menu && (
    <header data-testid="page-header" className={`relative flex shrink-0 flex-col pb-3 ${hero ? "gap-1" : "gap-3"} ${beside && hero ? "pt-2" : ""}`}>
      {hero && !beside && (
        <>
          <div ref={heroRef} className="-mx-3">
            <HeroBanner src={menu.bannerSrc!} alt={menu.bannerAlt ?? menu.name} curved={menu.curved}>
              {menu.inBanner}
            </HeroBanner>
          </div>
        </>
      )}
      {/* SHELL-2: Back on deep pages, the name in the middle, the Library button; the row scrolls with the page. */}
      <div ref={titleRef} data-testid="top-bar" className="flex min-h-11 items-center gap-1">
        {backSpot}
        <h1 className="min-w-0 flex-1 truncate text-center font-rounded text-lg font-bold">{menu.name}</h1>
        {helpButtons}
      </div>
      {/* SHELL-16: a page with no scene of its own yet shows its picture on a card. */}
      {!hero && !beside && menu.bannerSrc && (
        <div data-testid="location-banner" className="relative h-[120px] shrink-0 overflow-hidden rounded-2xl bg-peach-100 shadow-sm ring-1 ring-peach-100">
          <img key={menu.bannerSrc} decoding="sync" src={menu.bannerSrc} alt={menu.bannerAlt ?? menu.name} width={256} height={120} className="absolute inset-0 h-full w-full object-contain p-3" />
        </div>
      )}
    </header>
  );

  const solidBar = !!menu && (!!menu.solidBar || !launcher || beside);
  // SHELL-4: the last thing on a page can scroll clear of the bar: its height, the button standing up out of it, and 20 points.
  const clearOfBar = "pb-[calc(max(0.5rem,env(safe-area-inset-bottom))+5.25rem)]";

  // SHELL-22: nothing to scroll or bounce. A window too short for even the smallest tank still scrolls.
  const still = !!menu?.still;
  const scrolling = still && beside ? "flex touch-manipulation flex-col overflow-x-hidden overflow-y-auto" : still ? "flex touch-manipulation flex-col overflow-hidden [@media(max-height:520px)]:overflow-y-auto" : "overflow-x-hidden overflow-y-auto";

  // The shell is pinned to the web view's edges and never given its own height (docs/tech/frontend.md FE-8).
  return (
    <div className={`fixed inset-0 mx-auto flex w-full bg-cream text-bark shadow-xl ${beside ? "beside flex-row" : "flex-col"} ${menu ? "max-w-[var(--strip,440px)]" : "max-w-[440px]"}`}>
      {beside && (
        <div data-testid="scene" className="relative w-64 shrink-0 overflow-hidden bg-peach-600">
          {hero ? (
            <img key={menu.bannerSrc} data-testid="scene-picture" decoding="sync" src={menu.bannerSrc} alt={menu.bannerAlt ?? menu.name} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `${BANNER_FOCUS[menu.bannerSrc!] ?? 50}% 50%` }} />
          ) : (
            <img key={menu.bannerSrc ?? menu.hereSrc} data-testid="scene-picture" src={menu.bannerSrc ?? menu.hereSrc} alt="" width={160} height={160} className="absolute inset-0 m-auto h-40 w-40 rounded-3xl" />
          )}
          {/* Whoever stands in the picture is as big as on a phone, in the middle. */}
          {menu.inBanner && <div className="absolute bottom-19 left-1/2 aspect-[3/1] w-[430px] -translate-x-1/2">{menu.inBanner}</div>}
          {!menu.noBar && (
            <div data-testid="stats-row" className="scene-hud absolute inset-x-1.5 top-2 flex min-h-11 items-center rounded-full bg-card px-1.5 shadow-[0_4px_18px_rgb(52_36_28/0.25)]">
              {energyStat}
              {healthStat}
              {goldStat}
              {dateStat}
            </div>
          )}
          {launcher && (
            <div className="absolute inset-x-0 bottom-2.5 flex justify-center">
              <button type="button" aria-label={isOpen ? "Close The Crossroads" : "Open The Crossroads"} aria-expanded={isOpen} onClick={() => setLauncherOpen((o) => !o)} className="flex h-14 items-center gap-2 rounded-2xl bg-peach-600 pl-2 pr-3 font-rounded text-sm font-bold text-white shadow-md ring-2 ring-card active:bg-peach-500">
                <img key={isOpen ? "menu" : "here"} data-testid="launcher-picture" src={isOpen ? FARM_MENU_PICTURE : (menu.hereSrc ?? FARM_MENU_PICTURE)} alt="" width={40} height={40} decoding="sync" className="h-10 w-10 rounded-lg" />
                <span aria-hidden="true">The Crossroads</span>
              </button>
            </div>
          )}
        </div>
      )}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <header
          role={menu ? "presentation" : undefined}
          className={hero ? "pointer-events-none absolute inset-x-0 top-0 z-20" : !menu && !bare ? "border-b border-bark/10 bg-cream" : undefined}
        >
          {/* SHELL-16: over a picture, a fixed dark fade keeps the white clock readable, until the solid strip takes over. */}
          {hero && <div data-testid="status-scrim" aria-hidden="true" className="status-scrim absolute inset-x-0 top-0 h-[var(--safe-top,env(safe-area-inset-top))]" />}
          <div ref={stripRef} data-testid="status-strip" className="relative h-[var(--safe-top,env(safe-area-inset-top))] shrink-0 bg-peach-600" />
          {!menu && !bare && (
            <div className="flex min-h-11 items-center justify-center gap-2 px-4">
              <h1 className="font-rounded text-xl font-bold">Peachy Acres</h1>
            </div>
          )}
        </header>

        <div className="relative flex min-h-0 flex-1 flex-col">
          {/* SHELL-16: what shows above the picture when iOS bounces the page at its top. Behind the page, since iOS draws
              nothing placed above a scroller's start. */}
          {hero && !still && !beside && <div ref={behindRef} data-testid="behind-picture" aria-hidden="true" className="absolute inset-x-0 top-0 h-36 bg-peach-600" />}
          <main
            ref={mainRef}
            onScroll={onScroll}
            className={`relative min-h-0 flex-1 ${scrolling} overscroll-contain p-3 ${hero ? "pt-0" : ""} ${!menu || menu.noBar ? "pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom))+1rem)]" : solidBar ? "pb-6" : clearOfBar}`}
          >
            {pageHeader}
            {children}
          </main>
          {menu && (
            // SHELL-20: where you are, once the page's own title has scrolled away.
            <div
              data-testid="small-title"
              aria-hidden={!titleGone}
              inert={!titleGone}
              className={`small-title absolute inset-x-0 z-10 flex min-h-11 items-center gap-1 border-b border-bark/10 bg-cream px-3 py-0.5 ${hero ? "top-[var(--safe-top,env(safe-area-inset-top))]" : "top-0"} ${titleGone ? "opacity-100" : "pointer-events-none -translate-y-2 opacity-0"}`}
            >
              {backSpot}
              <p className="min-w-0 flex-1 truncate text-center font-rounded font-bold">{menu.name}</p>
              {helpButtons}
            </div>
          )}
          {/* DS-11: toasts drop in under the status bar, whatever the page has there. */}
          {overlay && <div className={`pointer-events-none absolute inset-x-0 z-30 ${hero ? "top-[var(--safe-top,env(safe-area-inset-top))]" : "top-0"}`}>{overlay}</div>}
        </div>

        {launcher && <FarmMenu open={isOpen} sections={launcher} recent={menu.recent ?? []} onClose={() => setLauncherOpen(false)} />}
      </div>

      {menu && !menu.noBar && !beside && (
        // SHELL-4: energy and health, the launcher button, Peachies over the level, and the date.
        <footer data-testid="footer" className={`z-40 px-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1 ${solidBar ? "relative bg-cream" : "pointer-events-none absolute inset-x-0 bottom-0"}`}>
          <div
            data-testid="stats-row"
            className={`pointer-events-auto min-h-13 items-center rounded-full bg-card px-3 shadow-[0_4px_18px_rgb(52_36_28/0.2)] max-[429px]:px-1.5 ${launcher ? "grid grid-cols-[1fr_auto_1fr]" : "flex"}`}
          >
            {launcher ? (
              <>
                <div className={side}>
                  {energyStat}
                  {healthStat}
                </div>
                <button
                  type="button"
                  aria-label={isOpen ? "Close The Crossroads" : "Open The Crossroads"}
                  aria-expanded={isOpen}
                  onClick={() => setLauncherOpen((o) => !o)}
                  className="relative z-10 -mb-1 -mt-4 flex h-16 min-h-11 w-16 min-w-11 shrink-0 flex-col items-center justify-center rounded-2xl bg-peach-600 shadow-md ring-2 ring-card active:bg-peach-500"
                >
                  {/* SHELL-4: open, the four tiles and an arrow down; closed, where you are and an arrow up. */}
                  <img key={isOpen ? "menu" : "here"} data-testid="launcher-picture" src={isOpen ? FARM_MENU_PICTURE : (menu.hereSrc ?? FARM_MENU_PICTURE)} alt="" width={40} height={40} decoding="sync" className="h-10 w-10 rounded-lg" />
                  <svg data-testid="menu-arrow" data-way={isOpen ? "down" : "up"} aria-hidden="true" viewBox="0 0 16 8" width={16} height={8} fill="none" stroke="white" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="mt-1">
                    <path d={isOpen ? "M3 2l5 4 5-4" : "M3 6l5-4 5 4"} />
                  </svg>
                </button>
                <div className={side}>
                  {goldStat}
                  {dateStat}
                </div>
              </>
            ) : (
              // In a battle only the stats show.
              <>
                {energyStat}
                {healthStat}
                {goldStat}
                {dateStat}
              </>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
