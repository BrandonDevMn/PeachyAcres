import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { itemIcon, menuIcon, monthIcon, statIcon } from "../icons";
import { MONTH_NAMES, spokenDate } from "../calendar";
import type { GameDate, PlayerStats, Stat } from "@shared/types";

// The game's frame, docs/ux/app-shell.md: a one-row top bar (Back on deep pages, the name), the
// content, and a footer (Lv, energy, health, the launcher button, Peachies, the date). The launcher
// covers the page above the footer. The top pads itself with the safe area (a terracotta strip,
// so the iPhone's white status bar stays readable) and the footer with the home indicator's. On
// wide screens the game stays a phone-width column.

/** One tile of the launcher (SHELL-14). */
export interface LauncherTile {
  id: string;
  label: string;
  /** Little text under the label (Town, TOWN-1). */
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
  /** SHELL-9: each page keeps its own scroll position. */
  scrollKey?: string;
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
      <img src={statIcon(kind)} alt="" width={16} height={16} className="h-4 w-4 shrink-0" />
      <span className="tabular-nums">
        {stat.current}/{stat.max}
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
      <img src={itemIcon("gold")} alt="" width={16} height={16} className="h-4 w-4" />
      <span>{gold}</span>
    </span>
  );
  const dateStat = date && (
    <span data-testid="game-date" aria-label={spokenDate(date)} className="flex items-center gap-0.5 tabular-nums">
      <img src={monthIcon(date.month)} alt="" width={16} height={16} className="h-4 w-4" />
      <span>{shortDate(date)}</span>
    </span>
  );
  const statClass = "flex min-w-0 items-center gap-2 whitespace-nowrap text-xs font-semibold";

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
            className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-3 ${menu ? "pb-3" : "pb-[calc(env(safe-area-inset-bottom)+1rem)]"}`}
          >
            {pageHeader}
            {children}
          </main>
          {overlay}
        </div>

        {launcher && (
          // SHELL-14: the launcher covers everything above the footer. It stays drawn while closed
          // (hidden and out of reach), so its pictures are ready when it opens.
          <div
            role="dialog"
            aria-label="Places"
            aria-hidden={!isOpen}
            inert={!isOpen}
            data-testid="launcher"
            className={`launcher-fade absolute inset-0 z-30 flex flex-col bg-cream ${isOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
          >
            <div className="h-[env(safe-area-inset-top)] shrink-0 bg-peach-600" />
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
              {launcher.map((section) => (
                <section key={section.title} aria-label={section.title} className="pb-4">
                  <h2 className="px-1 pb-2 font-rounded text-lg font-bold">{section.title}</h2>
                  <ul className="grid grid-cols-3 gap-2">
                    {section.tiles.map((tile) => (
                      <li key={tile.id} className="flex">
                        <button
                          type="button"
                          aria-label={tile.ariaLabel ?? tile.label}
                          onClick={() => {
                            setLauncherOpen(false);
                            tile.onClick();
                          }}
                          className="flex min-h-11 min-w-11 w-full flex-col items-center gap-1 rounded-2xl bg-card p-2 text-center shadow-sm active:scale-[0.98] active:bg-peach-100"
                        >
                          <img src={tile.iconSrc} alt="" width={48} height={48} className="h-12 w-12 rounded-xl bg-peach-100" />
                          <span className="line-clamp-2 text-xs font-semibold leading-tight">{tile.label}</span>
                          {tile.tagline && <span className="text-[11px] leading-tight text-bark/70">{tile.tagline}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        )}
      </div>

      {menu && (
        // SHELL-4: Lv, energy and health, the launcher button, Peachies and the date.
        <footer data-testid="footer" className="relative z-40 bg-peach-600 pb-[env(safe-area-inset-bottom)]">
          {launcher ? (
            <div data-testid="stats-row" className="grid min-h-14 grid-cols-[1fr_auto_1fr] items-center gap-1 border-t border-bark/10 bg-card px-1">
              <div className={`${statClass} justify-end`}>
                {level}
                {stats && <FooterStat kind="energy" label="Energy" stat={stats.energy} />}
                {stats && <FooterStat kind="health" label="Health" stat={stats.health} />}
              </div>
              <button
                type="button"
                aria-label={isOpen ? "Close places" : "Open places"}
                aria-expanded={isOpen}
                onClick={() => setLauncherOpen((o) => !o)}
                className={`${iconButton} h-12 w-12 rounded-full bg-peach-600 shadow-md ring-4 ring-card active:bg-peach-500 ${isOpen ? "bg-peach-500" : ""}`}
              >
                <img src={menuIcon("crossroads")} alt="" width={36} height={36} className="h-9 w-9 rounded-full" />
              </button>
              <div className={`${statClass} justify-start`}>
                {goldStat}
                {dateStat}
              </div>
            </div>
          ) : (
            // In a battle only the stats show.
            <div data-testid="stats-row" className={`${statClass} min-h-14 justify-center gap-2.5 border-t border-bark/10 bg-card px-1`}>
              {level}
              {stats && <FooterStat kind="energy" label="Energy" stat={stats.energy} />}
              {stats && <FooterStat kind="health" label="Health" stat={stats.health} />}
              {goldStat}
              {dateStat}
            </div>
          )}
        </footer>
      )}
    </div>
  );
}
