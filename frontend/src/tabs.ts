import type { Page } from "./menus";

// The four tabs at the bottom, docs/specs/031-ux-modernization.md rule 4.

export const TABS = ["explore", "farm", "bag", "you"] as const;
export type Tab = (typeof TABS)[number];

export const TAB_LABEL: Record<Tab, string> = { explore: "Explore", farm: "Farm", bag: "Bag", you: "You" };

/** Each tab's first page. */
export const TAB_ROOT: Record<Tab, Page> = { explore: "crossroads", farm: "farm", bag: "inventory", you: "player" };

const TAB_OF: Record<Page, Tab> = {
  crossroads: "explore",
  peachyville: "explore",
  gill: "explore",
  rocky: "explore",
  petunia: "explore",
  fishing: "explore",
  pond: "explore",
  mining: "explore",
  tunnel: "explore",
  woods: "explore",
  woodland: "explore",
  timber: "explore",
  marnie: "explore",
  news: "explore",
  community: "explore",
  mailbox: "farm",
  plots: "farm",
  walter: "explore",
  daisy: "explore",
  admin: "you",
  "admin-player": "you",
  "admin-log": "you",
  barns: "farm",
  barn: "farm",
  coops: "farm",
  coop: "farm",
  plot: "farm",
  battle: "explore",
  farm: "farm",
  inventory: "bag",
  player: "you",
  profile: "you",
  settings: "you",
  info: "you",
};

/** The tab a page lives in. */
export const tabOf = (page: Page): Tab => TAB_OF[page];

/** Rule 4: the tab bar steps aside on the fishing, mining and foraging scenes. */
export const hidesTabs = (page: Page): boolean => page === "pond" || page === "tunnel" || page === "woodland" || page === "battle";
