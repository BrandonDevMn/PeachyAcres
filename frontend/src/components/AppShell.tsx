import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { FARM_MENU_PICTURE, itemIcon, monthIcon, statIcon } from "../icons";
import { MONTH_NAMES, spokenDate } from "../calendar";
import type { GameDate, PlayerStats, Stat } from "@shared/types";
import FarmMenu from "./FarmMenu";

// The game's frame, docs/ux/app-shell.md: a one-row top bar (Back on deep pages, the name), the
// content, and a footer (Lv, energy, health, the launcher button, Peachies, the date). The launcher
// (FarmMenu) slides up over the page, above the footer. The top pads itself with the safe area (a terracotta strip,
// so the iPhone's white status bar stays readable) and the footer with the home indicator's. On
// wide screens the game stays a phone-width column.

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
  /** SHELL-16: the picture that establishes this page as a place; none where the page has its own (ACT-1). */
  bannerSrc?: string;
  /** Empty for decorative artwork whose page title already supplies the meaning. */
  bannerAlt?: string;
  /** Scene art fills the banner; existing icon art is centred until that place has a scene. */
  bannerFit?: "cover" | "contain";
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
  /** SHELL-4, SHELL-14: the launcher and its button (none in a battle). */
  launcher?: LauncherSection[];
  /** SHELL-18: the ids of the last places opened, newest first. */
  recent?: readonly string[];
  /** SHELL-9: each page keeps its own scroll position. */
  scrollKey?: string;
}

/** SHELL-4: Peachies in the footer: "259", and from 10,000 "12.3k", never rounded up. VoiceOver reads them all. */
export function shortGold(gold: number): string {
  if (gold < 10_000) return `${gold}`;
  const [size, unit] = gold < 1_000_000 ? [1_000, "k"] : [1_000_000, "m"];
  return `${Math.floor((gold / size) * 10) / 10}${unit}`;
}

/** The short date in the footer: "Spring 11". */
export function shortDate({ month, day }: GameDate): string {
  return `${MONTH_NAMES[month]} ${day}`;
}

function FooterStat({ kind, label, stat }: { kind: "energy" | "health"; label: string; stat: Stat }) {
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={stat.max}
      aria-valuenow={stat.current}
      aria-valuetext={`${stat.current} of ${stat.max}`}
      className="flex items-center gap-0.5"
    >
      <img src={statIcon(kind)} alt="" width={14} height={14} className="h-3.5 w-3.5 shrink-0" />
      <span className="tabular-nums">
        {stat.current}
        {/* A narrower phone has no room for both (SHELL-4). */}
        <span className="max-[439px]:hidden">/{stat.max}</span>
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
  const [launcherOpen, setLauncherOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const scrolls = useRef(new Map<string, number>());
  const shownKey = useRef<string | undefined>(undefined);

  // Leaving a page remembers how far down it was; coming back puts it there again.
  useLayoutEffect(() => {
    const main = mainRef.current!;
    const key = menu?.scrollKey;
    if (shownKey.current === key) return;
    shownKey.current = key;
    main.scrollTop = key ? (scrolls.current.get(key) ?? 0) : 0;
  });
  const onScroll = () => {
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

  const level = menu?.player.level !== undefined && (
    <span data-testid="footer-level" aria-label={`Level ${menu.player.level}`} className="tabular-nums text-peach-600">
      Lv {menu.player.level}
    </span>
  );
  const goldStat = gold !== undefined && gold !== null && (
    <span data-testid="hud-gold" aria-label={`${gold} gold`} className="flex shrink-0 items-center gap-0.5 tabular-nums">
      <img src={itemIcon("gold")} alt="" width={14} height={14} className="h-3.5 w-3.5" />
      <span>{shortGold(gold)}</span>
    </span>
  );
  const dateStat = date && (
    <span data-testid="game-date" aria-label={spokenDate(date)} className="flex items-center gap-0.5 tabular-nums">
      <img src={monthIcon(date.month)} alt="" width={14} height={14} className="h-3.5 w-3.5" />
      <span>{shortDate(date)}</span>
    </span>
  );
  const statClass = "flex min-w-0 items-center gap-1.5 whitespace-nowrap text-xs font-semibold";

  const pageHeader = menu && (
    <header data-testid="page-header" className="flex flex-col gap-3 pb-3">
      {/* SHELL-2: Back on deep pages, the name in the middle; the row scrolls with the page. */}
      <div data-testid="top-bar" className="flex min-h-11 items-center gap-1">
        <div className="flex w-20 shrink-0 items-center">
          {menu.back && (
            <button type="button" aria-label={menu.back.ariaLabel} onClick={menu.back.onClick} className={`${iconButton} gap-0.5 px-2 font-semibold`}>
              <span aria-hidden="true" className="text-2xl leading-none">
                ‹
              </span>
              <span>Back</span>
            </button>
          )}
        </div>
        <h1 className="min-w-0 flex-1 truncate text-center font-rounded text-lg font-bold">{menu.name}</h1>
        <div className="w-20 shrink-0" />
      </div>
      {/* SHELL-16: a static location banner. Interaction and animation belong below it. */}
      {menu.bannerSrc && (
      <div data-testid="location-banner" className="relative h-[120px] shrink-0 overflow-hidden rounded-2xl bg-peach-100 shadow-sm ring-1 ring-peach-100">
        {/* Keyed by its picture: a reused <img> keeps showing the last page's until the new one loads. */}
        <img
          key={menu.bannerSrc}
          decoding="sync"
          src={menu.bannerSrc}
          alt={menu.bannerAlt ?? menu.name}
          width={256}
          height={120}
          className={`absolute inset-0 h-full w-full ${menu.bannerFit === "contain" ? "object-contain p-3" : "object-cover"}`}
        />
      </div>
      )}
    </header>
  );

  // The shell is pinned to the web view's edges and never given its own height (docs/tech/frontend.md FE-8).
  return (
    <div className="fixed inset-0 mx-auto flex w-full max-w-[440px] flex-col bg-cream text-bark shadow-xl">
      <div className="relative flex min-h-0 flex-1 flex-col">
        <header role={menu ? "presentation" : undefined} className={!menu && !bare ? "border-b border-bark/10 bg-cream" : undefined}>
          <div data-testid="status-strip" className="h-[env(safe-area-inset-top)] shrink-0 bg-peach-600" />
          {!menu && !bare && (
            <div className="flex min-h-11 items-center justify-center gap-2 px-4">
              <h1 className="font-rounded text-xl font-bold">Peachy Acres</h1>
            </div>
          )}
        </header>

        <div className="relative flex min-h-0 flex-1 flex-col">
          <main
            ref={mainRef}
            onScroll={onScroll}
            className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-3 ${menu ? "pb-6" : "pb-[calc(env(safe-area-inset-bottom)+1rem)]"}`}
          >
            {pageHeader}
            {children}
          </main>
          {overlay}
        </div>

        {launcher && <FarmMenu open={isOpen} sections={launcher} recent={menu.recent ?? []} onClose={() => setLauncherOpen(false)} />}
      </div>

      {menu && (
        // SHELL-4: Lv, energy and health, the launcher button, Peachies and the date.
        <footer data-testid="footer" className="relative z-40 bg-cream px-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1">
          {/* The page fades out as it goes under the bar. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-full h-3 bg-gradient-to-t from-cream to-transparent" />
          <div
            data-testid="stats-row"
            className={`min-h-13 items-center rounded-full bg-card px-3 shadow-md ring-1 ring-peach-600/50 ${launcher ? "grid grid-cols-[1fr_auto_1fr] gap-1" : `${statClass} justify-center gap-2.5`}`}
          >
            {launcher ? (
              <>
                <div className={`${statClass} justify-end`}>
                  {level}
                  {stats && <FooterStat kind="energy" label="Energy" stat={stats.energy} />}
                  {stats && <FooterStat kind="health" label="Health" stat={stats.health} />}
                </div>
                <button
                  type="button"
                  aria-label={isOpen ? "Close farm menu" : "Open farm menu"}
                  aria-expanded={isOpen}
                  onClick={() => setLauncherOpen((o) => !o)}
                  className="relative z-10 -mb-1 -mt-4 flex h-16 min-h-11 w-16 min-w-11 shrink-0 flex-col items-center justify-center rounded-2xl bg-peach-600 shadow-md ring-2 ring-card active:bg-peach-500"
                >
                  <img src={FARM_MENU_PICTURE} alt="" width={52} height={52} className={isOpen ? "h-11 w-11" : "h-13 w-13"} />
                  {isOpen && (
                    <svg data-testid="menu-arrow" aria-hidden="true" viewBox="0 0 16 8" width={16} height={8} fill="none" stroke="white" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="mt-1">
                      <path d="M3 2l5 4 5-4" />
                    </svg>
                  )}
                </button>
                <div className={`${statClass} justify-start`}>
                  {goldStat}
                  {dateStat}
                </div>
              </>
            ) : (
              // In a battle only the stats show.
              <>
                {level}
                {stats && <FooterStat kind="energy" label="Energy" stat={stats.energy} />}
                {stats && <FooterStat kind="health" label="Health" stat={stats.health} />}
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
