import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { itemIcon, menuIcon, monthIcon, statIcon } from "../icons";
import { MONTH_NAMES, spokenDate } from "../calendar";
import InfoDialog from "./InfoDialog";
import type { GameDate, PlayerStats, Stat } from "@shared/types";

// The game's frame, docs/specs/052-ui-rewrite.md: a one-row top bar (Back or ☰, the name, ⓘ),
// the content, and a footer (Home, energy, health, Gold, the date, Bag). The ☰ menu slides in
// from the left. The top pads itself with the safe area (a terracotta strip, so the iPhone's
// white status bar stays readable) and the footer with the home indicator's. On wide screens
// the game stays a phone-width column.

/** One row of the ☰ menu (rule 3). */
export interface NavItem {
  id: string;
  label: string;
  iconSrc: string;
  /** A count shown on the row (new letters on the Mailbox). */
  badge?: number;
  onClick: () => void;
}

/** A game page's frame. */
export interface MenuBar {
  /** Where you are. */
  name: string;
  info: { title: string; text: string; label: string };
  player: {
    stats?: PlayerStats;
    date?: GameDate;
    /** docs/design/player.md: the character level ("Lv 3" in the footer). */
    level?: number;
  };
  /** Gold in the backpack, once it has loaded. */
  gold?: number | null;
  /** Rule 1 and 4: Back to the parent page, if there is one. */
  back?: { ariaLabel: string; onClick: () => void };
  /** Rule 3: the ☰ menu (only on the Crossroads). */
  nav?: NavItem[];
  /** Rule 2: Home and Bag in the footer (hidden in a battle). */
  footer?: { onHome: () => void; onBag: () => void };
  /** Rule 9: each page keeps its own scroll position. */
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
  const [infoOpen, setInfoOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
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

  // Rule 3: Escape closes the menu.
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setNavOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

  const nav = menu?.nav;
  const stats = menu?.player.stats;
  const date = menu?.player.date;
  const gold = menu?.gold;

  // The shell is pinned to the web view's edges and never given its own height (docs/tech/frontend.md FE-8).
  return (
    <div className="fixed inset-0 mx-auto flex w-full max-w-[440px] flex-col bg-cream text-bark shadow-xl">
      <header className="border-b border-bark/10 bg-cream">
        <div data-testid="status-strip" className="h-[env(safe-area-inset-top)] bg-peach-600" />
        {menu ? (
          // Rule 1: one row. Back (or ☰), the name in the middle, ⓘ.
          <div data-testid="top-bar" className="flex min-h-11 items-center gap-1 px-1">
            <div className="flex w-20 shrink-0 items-center">
              {menu.back ? (
                <button type="button" aria-label={menu.back.ariaLabel} onClick={menu.back.onClick} className={`${iconButton} gap-0.5 px-2 font-semibold`}>
                  <span aria-hidden="true" className="text-2xl leading-none">
                    ‹
                  </span>
                  <span>Back</span>
                </button>
              ) : nav ? (
                <button type="button" aria-label="Menu" aria-expanded={navOpen} onClick={() => setNavOpen(true)} className={iconButton}>
                  <span aria-hidden="true" className="flex w-5 flex-col gap-1">
                    <span className="h-0.5 rounded bg-current" />
                    <span className="h-0.5 rounded bg-current" />
                    <span className="h-0.5 rounded bg-current" />
                  </span>
                </button>
              ) : null}
            </div>
            <h1 className="min-w-0 flex-1 truncate text-center font-rounded text-lg font-bold">
              {menu.name}
            </h1>
            <div className="flex w-20 shrink-0 justify-end">
              <button type="button" aria-label={menu.info.label} onClick={() => setInfoOpen(true)} className={`${iconButton} rounded-full`}>
                <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-current text-sm font-bold">
                  i
                </span>
              </button>
            </div>
          </div>
        ) : bare ? null : (
          <div className="flex min-h-11 items-center justify-center gap-2 px-4">
            <h1 className="font-rounded text-xl font-bold">Peachy Acres</h1>
          </div>
        )}
      </header>

      {menu && infoOpen && <InfoDialog title={menu.info.title} text={menu.info.text} onClose={() => setInfoOpen(false)} />}

      <div className="relative flex min-h-0 flex-1 flex-col">
        <main
          ref={mainRef}
          onScroll={onScroll}
          className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-3 ${menu ? "pb-3" : "pb-[calc(env(safe-area-inset-bottom)+1rem)]"}`}
        >
          {children}
        </main>
        {overlay}
      </div>

      {menu && (
        // Rule 2: Home, the stats, Bag.
        <footer data-testid="footer" className="border-t border-bark/10 bg-card pb-[env(safe-area-inset-bottom)]">
          <div className="flex min-h-11 items-center gap-1 px-1">
            {menu.footer ? (
              <button type="button" aria-label="Home" onClick={menu.footer.onHome} className={iconButton}>
                <img src={menuIcon("crossroads")} alt="" width={28} height={28} className="h-7 w-7" />
              </button>
            ) : (
              <span className="w-2" />
            )}
            <div data-testid="stats-row" className="flex min-w-0 flex-1 items-center justify-center gap-2.5 whitespace-nowrap text-xs font-semibold">
              {menu.player.level !== undefined && (
                <span data-testid="footer-level" aria-label={`Level ${menu.player.level}`} className="tabular-nums text-peach-600">
                  Lv {menu.player.level}
                </span>
              )}
              {stats && <FooterStat kind="energy" label="Energy" stat={stats.energy} />}
              {stats && <FooterStat kind="health" label="Health" stat={stats.health} />}
              {gold !== undefined && gold !== null && (
                <span data-testid="hud-gold" aria-label={`${gold} gold`} className="flex shrink-0 items-center gap-0.5 tabular-nums">
                  <img src={itemIcon("gold")} alt="" width={16} height={16} className="h-4 w-4" />
                  <span>{gold}</span>
                </span>
              )}
              {date && (
                <span data-testid="game-date" aria-label={spokenDate(date)} className="flex items-center gap-0.5 tabular-nums">
                  <img src={monthIcon(date.month)} alt="" width={16} height={16} className="h-4 w-4" />
                  <span>{shortDate(date)}</span>
                </span>
              )}
            </div>
            {menu.footer ? (
              <button type="button" aria-label="Bag" onClick={menu.footer.onBag} className={iconButton}>
                <img src={menuIcon("inventory")} alt="" width={28} height={28} className="h-7 w-7" />
              </button>
            ) : (
              <span className="w-2" />
            )}
          </div>
        </footer>
      )}

      {nav && (
        // Rule 3: the menu slides in from the left over a dimmed page. It stays drawn while closed
        // (hidden and out of reach), so its pictures are ready when it opens (bug 2026-12-19).
        <div
          aria-hidden={!navOpen}
          inert={!navOpen}
          data-testid="nav-layer"
          className={`fixed inset-0 z-40 mx-auto max-w-[440px] ${navOpen ? "" : "pointer-events-none"}`}
        >
          <button
            type="button"
            aria-label="Close the menu"
            data-testid="nav-backdrop"
            onClick={() => setNavOpen(false)}
            className={`nav-fade absolute inset-0 h-full w-full bg-bark/40 ${navOpen ? "opacity-100" : "opacity-0"}`}
          />
          <nav
            aria-label="Menu"
            className={`nav-slide absolute inset-y-0 left-0 flex w-[78%] max-w-80 flex-col bg-cream ${navOpen ? "translate-x-0 shadow-xl" : "-translate-x-full"}`}
          >
            <div className="h-[env(safe-area-inset-top)] bg-peach-600" />
            <div className="flex min-h-11 items-center justify-between border-b border-bark/10 pl-4 pr-1">
              <p className="font-rounded text-lg font-bold">Peachy Acres</p>
              <button type="button" aria-label="Close" onClick={() => setNavOpen(false)} className={`${iconButton} text-2xl`}>
                ✕
              </button>
            </div>
            <ul className="min-h-0 flex-1 overflow-y-auto py-1 pb-[env(safe-area-inset-bottom)]">
              {nav.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setNavOpen(false);
                      item.onClick();
                    }}
                    className="flex min-h-11 w-full items-center gap-3 px-4 py-1 text-left font-semibold active:bg-peach-100"
                  >
                    <img src={item.iconSrc} alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-lg" />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {!!item.badge && (
                      <span data-testid={`badge-${item.id}`} className="flex h-5 min-w-5 items-center justify-center rounded-full bg-peach-600 px-1 text-[11px] font-bold leading-none text-white">
                        {item.badge}
                        <span className="sr-only">{item.badge === 1 ? " new letter" : " new letters"}</span>
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}
    </div>
  );
}
