import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import {
  characterIcon,
  farmIcon,
  itemIcon,
  menuIcon,
  monthIcon,
} from "../icons";
import { hudDate, spokenDate } from "../calendar";
import { TABS, TAB_LABEL, type Tab } from "../tabs";
import InfoDialog from "./InfoDialog";
import StatsRow from "./StatsRow";
import type { GameDate, PlayerStats } from "@shared/types";

// The HUD on top, the scrolling content, and the tab bar at the bottom,
// docs/specs/031-ux-modernization.md rules 2 to 5. The top pads itself with the safe area (a
// terracotta strip, so the iPhone's white status bar stays readable) and the tab bar with the
// home indicator's. On wide screens the game stays a phone-width column.

/** A menu screen's HUD (spec 031 rule 2; the info pop-up is spec 006's). */
export interface MenuBar {
  /** Where you are. */
  name: string;
  info: { title: string; text: string; label: string };
  player: {
    userName: string;
    iconId: string;
    stats?: PlayerStats;
    date?: GameDate;
  };
  /** Gold in the backpack, once it has loaded. */
  gold?: number | null;
  /** Rule 5: the way back to the parent page, if there is one. */
  back?: { name: string; ariaLabel: string; onClick: () => void };
  /** Rule 4: the tab bar, unless this page hides it. */
  tabs?: { current: Tab; farmIconId: string; onSelect: (tab: Tab) => void; /** Spec 043 rule 8: a count on a tab (new letters on Farm). */ badges?: Partial<Record<Tab, number>> };
  /** Rule 4: each page keeps its own scroll position. */
  scrollKey?: string;
}

function tabIcon(tab: Tab, menu: MenuBar, farmIconId: string): string {
  if (tab === "explore") return menuIcon("crossroads");
  if (tab === "farm") return farmIcon(farmIconId);
  if (tab === "bag") return menuIcon("inventory");
  return characterIcon(menu.player.iconId);
}

export default function AppShell({
  children,
  menu,
  overlay,
  bare = false,
}: {
  children: ReactNode;
  menu?: MenuBar;
  /** Spec 035 rule 1: floats over the top of the content, under the HUD (the toasts). */
  overlay?: ReactNode;
  /** Spec 035 rule 5: no small title (the welcome has its own wordmark). */
  bare?: boolean;
}) {
  const [infoOpen, setInfoOpen] = useState(false);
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
    if (menu?.scrollKey)
      scrolls.current.set(menu.scrollKey, mainRef.current!.scrollTop);
  };

  // The shell is pinned to the web view's edges and never given its own height (spec 001, AC-14).
  return (
    <div className="fixed inset-0 mx-auto flex w-full max-w-[440px] flex-col bg-cream text-bark shadow-xl">
      <header className="border-b border-bark/10 bg-cream">
        <div
          data-testid="status-strip"
          className="h-[env(safe-area-inset-top)] bg-peach-600"
        />
        {menu ? (
          <div className="flex flex-col gap-1 px-4 pb-2 pt-1">
            {menu.back ? (
              <button
                type="button"
                aria-label={menu.back.ariaLabel}
                onClick={menu.back.onClick}
                className="-ml-2 flex min-h-11 min-w-11 items-center gap-1 self-start rounded-lg px-2 font-semibold text-peach-600"
              >
                <span aria-hidden="true" className="text-2xl leading-none">
                  ‹
                </span>
                <span>{menu.back.name}</span>
              </button>
            ) : (
              <div className="h-1" />
            )}
            <div className="flex items-center gap-2">
              <h1
                key={menu.name}
                className="title-fade min-w-0 truncate font-rounded text-2xl font-bold"
              >
                {menu.name}
              </h1>
              <button
                type="button"
                aria-label={menu.info.label}
                onClick={() => setInfoOpen(true)}
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-peach-600"
              >
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-current text-sm font-bold"
                >
                  i
                </span>
              </button>
              {menu.gold !== undefined && menu.gold !== null && (
                <p
                  data-testid="hud-gold"
                  aria-label={`${menu.gold} gold`}
                  className="ml-auto flex shrink-0 items-center gap-1 font-bold tabular-nums"
                >
                  <img
                    src={itemIcon("gold")}
                    alt=""
                    width={20}
                    height={20}
                    className="h-5 w-5"
                  />
                  <span>{menu.gold}</span>
                </p>
              )}
            </div>
            {menu.player.date && (
              // Spec 019 rule 6, in the new HUD: "Sprong · Day 1 · Year 1".
              <p
                data-testid="game-date"
                aria-label={spokenDate(menu.player.date)}
                className="flex items-center gap-1.5 text-sm text-bark/80"
              >
                <img
                  src={monthIcon(menu.player.date.month)}
                  alt=""
                  width={16}
                  height={16}
                  className="h-4 w-4 shrink-0"
                />
                <span className="whitespace-nowrap tabular-nums">
                  {hudDate(menu.player.date)}
                </span>
              </p>
            )}
            {/* Spec 018: energy and health, with numbers. */}
            {menu.player.stats && <StatsRow stats={menu.player.stats} />}
          </div>
        ) : bare ? null : (
          <div className="flex min-h-11 items-center justify-center gap-2 px-4">
            <h1 className="font-rounded text-xl font-bold">Peachy Acres</h1>
          </div>
        )}
      </header>

      {menu && infoOpen && (
        <InfoDialog
          title={menu.info.title}
          text={menu.info.text}
          onClose={() => setInfoOpen(false)}
        />
      )}

      <div className="relative flex min-h-0 flex-1 flex-col">
      <main
        ref={mainRef}
        onScroll={onScroll}
        className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-4 ${menu?.tabs ? "pb-4" : "pb-[calc(env(safe-area-inset-bottom)+1rem)]"}`}
      >
        {children}
      </main>
        {overlay}
      </div>

      {menu?.tabs && (
        <nav
          aria-label="Tabs"
          className="border-t border-bark/10 bg-card pb-[env(safe-area-inset-bottom)]"
        >
          <div className="flex">
            {TABS.map((tab) => {
              const selected = tab === menu.tabs!.current;
              const badge = menu.tabs!.badges?.[tab] ?? 0;
              return (
                <button
                  key={tab}
                  type="button"
                  aria-current={selected ? "page" : undefined}
                  onClick={() => menu.tabs!.onSelect(tab)}
                  className={`flex min-h-11 min-h-14 min-w-11 flex-1 flex-col items-center justify-center gap-0.5 pt-1 text-xs font-semibold ${selected ? "text-peach-600" : "text-bark/70"}`}
                >
                  <span
                    className={`relative flex h-8 w-12 items-center justify-center rounded-full ${selected ? "bg-peach-100" : ""}`}
                  >
                    {badge > 0 && (
                      <span
                        data-testid={`badge-${tab}`}
                        className="absolute -top-1 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-peach-600 px-1 text-[11px] font-bold leading-none text-white"
                      >
                        {badge}
                      </span>
                    )}
                    <img
                      src={tabIcon(tab, menu, menu.tabs!.farmIconId)}
                      alt=""
                      width={24}
                      height={24}
                      className="h-6 w-6"
                    />
                  </span>
                  {TAB_LABEL[tab]}
                  {badge > 0 && <span className="sr-only">, {badge === 1 ? "1 new letter" : `${badge} new letters`}</span>}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
