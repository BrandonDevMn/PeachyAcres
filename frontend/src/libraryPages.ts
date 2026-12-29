import type { Boss } from "@shared/bosses";
import type { Page } from "./menus";

// The library page each page's Library button opens, docs/ux/library.md (LIBUI-7). A test checks that they all exist (LIB-11).

export const LIBRARY_PAGE: Record<Page, string | null> = {
  "empty-launcher": "place:todos",
  inventory: "how:bag",
  "fishe-dex": "how:fishing#fishe-dex",
  profile: "how:skills",
  relationships: "how:jobs#hearts",
  // Out and about
  pond: "how:fishing",
  tunnel: "how:mining",
  woodland: "how:foraging",
  delving: "how:delving",
  battle: "how:fighting",
  // The farm
  farm: "how:farmers",
  sleep: "how:sleep",
  mailbox: "place:mailbox",
  calendar: "place:calendar",
  plots: "how:farming",
  plot: "how:farming",
  barns: "how:animals",
  barn: "how:animals",
  coops: "how:animals",
  coop: "how:animals",
  dogs: "how:dogs",
  workbench: "how:crafting",
  kitchen: "how:cooking",
  smelters: "how:smelting",
  creamery: "how:creamery",
  alchemy: "how:alchemy",
  "magic-table": "how:magic",
  aquarium: "place:aquarium",
  bonfire: "place:bonfire",
  // The town: a shopkeeper's page has all their prices
  gill: "person:gill",
  rocky: "person:rocky",
  petunia: "person:petunia",
  marnie: "person:marnie",
  walter: "person:walter",
  brewce: "person:brewce",
  daisy: "person:daisy",
  taylor: "person:taylor",
  lola: "person:lola",
  community: "how:town-goal",
  guilds: "how:guilds",
  guild: "how:guilds",
  "guild-member": "how:guilds",
  "guild-aquarium": "place:aquarium",
  news: "place:news",
  sell: "how:selling",
  // Games and the rest
  slots: "how:slots",
  blackjack: "how:blackjack",
  "hay-there": "how:hay-there",
  "tug-of-war": "how:tug-of-war",
  "dig-site": "how:dig-site",
  "chop-chop": "how:chop-chop",
  room: "how:rooms",
  solitaire: "how:solitaire",
  dice: "how:dice-and-life",
  "life-counter": "how:dice-and-life",
  settings: "how:settings",
  updater: "how:settings#updater",
  farmers: "how:farmers",
  // None: the library itself, and what only an admin sees
  library: null,
  "library-topic": null,
  admin: null,
  "admin-player": null,
  "admin-log": null,
};

/** LIBUI-11: the pages that are a game, whose button opens the rules there. The live games have theirs on their own screens (ROOM-27). */
export const GAME_PAGES: readonly Page[] = ["slots", "blackjack", "hay-there", "solitaire", "tug-of-war", "dig-site", "chop-chop"];

/** The same, but where one of the mine's bosses is, its own page: on its stage, and in the fight. */
export const libraryFor = (page: Page, boss: Boss | null): string | null => (boss && (page === "tunnel" || page === "battle") ? `monster:${boss.id}` : LIBRARY_PAGE[page]);
