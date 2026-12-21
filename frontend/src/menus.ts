import { balance } from "@shared/balance";
import { ITEMS } from "@shared/items";
import type { Pond } from "@shared/ponds";
import type { Tunnel } from "@shared/tunnels";
import type { Woodland } from "@shared/woodlands";
import { fieldIcon, menuIcon, personIcon } from "./icons";

// Every page, its parent and its ⓘ text: docs/ux/app-shell.md (SHELL-1). Change the doc before
// changing the wording.

export interface MenuInfo {
  /** Title in the top bar and the pop-up. */
  name: string;
  /** Accessible name of the top-right icon button. */
  aboutLabel: string;
  /** The pop-up's explanation. */
  info: string;
}

export const CROSSROADS: MenuInfo = {
  name: "Crossroads",
  aboutLabel: "About the Crossroads",
  info: "The Crossroads is the heart of Peachy Acres. Paths from here will lead to every part of your farm and beyond. New paths are coming soon.",
};

export const PLAYER_PAGE: MenuInfo = {
  name: "Your page",
  aboutLabel: "About your page",
  info: "This is your page. Soon you will see your farmer and your farm here, and change your name and pictures.",
};

export const PEACHYVILLE: MenuInfo = {
  name: "Peachyville",
  aboutLabel: "About Peachyville",
  info: "Peachyville is the town down the road from your farm. Shop, trade and meet your neighbours here.",
};

export const INVENTORY: MenuInfo = {
  name: "Inventory",
  aboutLabel: "About your inventory",
  info: "Your backpack holds everything you carry. Items you find, buy and catch will show up here.",
};

// The menu screens, how they are titled, and where their back row goes (specs 005 to 008).

export const SETTINGS: MenuInfo = {
  name: "Settings",
  aboutLabel: "About settings",
  info: "Settings for your game. More options are coming soon.",
};

export const INFO: MenuInfo = {
  name: "Info",
  aboutLabel: "About this build",
  info: "When this copy of the game was built. Handy when something looks wrong.",
};

export const PROFILE: MenuInfo = {
  name: "Profile",
  aboutLabel: "About your profile",
  info: "Your profile is your name and picture. Change them here whenever you like.",
};

// Fishing, docs/design/gathering.md.

export const FISHING: MenuInfo = {
  name: "Go fishing",
  aboutLabel: "About fishing",
  info: "Each season has its own pond, with trout and one fish you can only catch there. Each cast costs 10 energy, and you need a fishing pole.",
};

export const MINING: MenuInfo = {
  name: "Go mining",
  aboutLabel: "About mining",
  info: "Each season has its own tunnel, with stone and one jewel you can only find there. Each swing costs 10 energy, and you need a pickaxe.",
};

export const ROCKY: MenuInfo = {
  name: "Rocky McPebble",
  aboutLabel: "About Rocky McPebble",
  info: "An eccentric geologist who insists every rock has feelings. He buys stone and precious jewels, keeps a pet pebble named Gerald, and gets unreasonably excited about shiny objects.",
};

/** A seasonal tunnel's menu (docs/design/gathering.md). */
export function tunnelMenu(tunnel: Tunnel): PageConfig {
  const jewel = ITEMS.find((i) => i.id === tunnel.jewel)!.name;
  return {
    info: {
      name: tunnel.name,
      aboutLabel: `About ${tunnel.name}`,
      info: `${tunnel.about} Swing for 10 energy. Roll 51 or higher to find something: usually stone, sometimes a ${jewel}.`,
    },
    iconSrc: menuIcon(tunnel.id),
    parent: "crossroads",
  };
}

/** A seasonal pond's menu (docs/design/gathering.md). */
export function pondMenu(pond: Pond): PageConfig {
  const fish = ITEMS.find((i) => i.id === pond.fish)!.name;
  return {
    info: {
      name: pond.name,
      aboutLabel: `About ${pond.name}`,
      info: `Cast a line for 10 energy. Roll 51 or higher to catch a fish: usually a trout, sometimes a ${fish}.`,
    },
    iconSrc: menuIcon(pond.id),
    parent: "crossroads",
  };
}

// Foraging and Timber McStump, docs/design/gathering.md and 038-timber-mcstump.md.

export const WOODS: MenuInfo = {
  name: "The Woods",
  aboutLabel: "About the woods",
  info: "Each season has its own woodland, with oak wood and one find you can only make there. Each forage costs 10 energy, and you need an axe.",
};

export const TIMBER: MenuInfo = {
  name: "Timber McStump",
  aboutLabel: "About Timber McStump",
  info: "A burly, good-natured lumberjack who buys wood and unusual woodland discoveries. Timber claims he can identify any tree by licking its bark. He is terrified of squirrels and refuses to explain why.",
};

// The Community Center's Bonnie McTogether and the farm's Mailbox, docs/design/community.md.
export const BONNIE_INFO: MenuInfo = {
  name: "Bonnie McTogether",
  aboutLabel: "About Bonnie McTogether",
  info: "Bonnie is an enthusiastic community organizer who believes anything can be accomplished with teamwork, a clipboard and a plate of cookies. She keeps a scrapbook of every town achievement and insists on throwing a celebration whenever someone donates the first log of the week. Her emergency confetti cupboard is considerably larger than her actual office.",
};

export const MAILBOX: MenuInfo = {
  name: "Mailbox",
  aboutLabel: "About the Mailbox",
  info: "Letters for you arrive here, like Bonnie's medals for a top-3 week. Open a letter and tap Take to put what's inside in your Bag.",
};

// Walter McHammer and barns, docs/design/animals.md.
export const WALTER: MenuInfo = {
  name: "Walter McHammer",
  aboutLabel: "About Walter McHammer",
  info: "Walter is a good-natured carpenter who believes anything can be fixed with a hammer, a few nails and a cup of tea. He insists on giving every barn he builds a name and quietly wishes it good luck before leaving. His own garden shed has been under construction for eleven years.",
};

// The admin panel, docs/design/admin.md.
export const ADMIN: MenuInfo = {
  name: "Admin",
  aboutLabel: "About the Admin panel",
  info: "Only admins see this. Look up any player, and add or remove items in their Bag. Every change is logged.",
};

// Daisy McMoo, docs/design/animals.md.
export const DAISY: MenuInfo = {
  name: "Daisy McMoo",
  aboutLabel: "About Daisy McMoo",
  info: "Daisy is a cheerful livestock dealer who knows every cow in Peachyville by name, birthday and favorite snack. She insists that happy cows produce happier milk and reads them bedtime stories whenever business is slow. Her favorite cow, Pudding, has been employee of the month for six consecutive years.",
};

export const BARNS: MenuInfo = {
  name: "Barns",
  aboutLabel: "About Barns",
  info: "Your barns, built by Walter McHammer in Peachyville. Each has 4 stalls and a feeding trough. Fill the trough with 1 feed before you sleep, and the cows in that barn can give milk the next day.",
};

// Chicken coops, docs/design/animals.md.
export const COOPS_INFO: MenuInfo = {
  name: "Coops",
  aboutLabel: "About Coops",
  info: "Your chicken coops, built by Walter McHammer in Peachyville. Each has 4 nest boxes and a feeding trough. Fill the trough with 1 feed before you sleep, and the chickens in that coop can lay eggs the next day.",
};

/** A coop's page, named after its number. */
export function coopMenu(coop: number): PageConfig {
  return {
    info: {
      name: `Coop ${coop}`,
      aboutLabel: `About Coop ${coop}`,
      info: `Coop ${coop} has ${balance.animals.perBuilding} nest boxes and a feeding trough. Fill the trough before you sleep; a fed chicken lays an egg at your Ranching chance when you gather the next day.`,
    },
    iconSrc: menuIcon("coops"),
    parent: "coops",
  };
}

/** A barn's page, named after its number. */
export function barnMenu(barn: number): PageConfig {
  return {
    info: {
      name: `Barn ${barn}`,
      aboutLabel: `About Barn ${barn}`,
      info: `Barn ${barn} has ${balance.animals.perBuilding} stalls and a feeding trough. Fill the trough before you sleep; a fed cow gives milk at your Ranching chance when you milk her the next day.`,
    },
    iconSrc: menuIcon("barns"),
    parent: "barns",
  };
}

// Plots, docs/design/farming.md.
export const PLOTS: MenuInfo = {
  name: "Plots",
  aboutLabel: "About Plots",
  info: "Your fields. Plot 1 came with the house; buy more here. Each plot has 10 slots: plant this season's seeds, water them once a day, and harvest when they're ripe.",
};

/** A plot's page, named after its number (docs/design/farming.md). */
export function plotMenu(plot: number): PageConfig {
  return {
    info: {
      name: `Plot ${plot}`,
      aboutLabel: `About Plot ${plot}`,
      info: `Plot ${plot} has 10 slots. Plant this season's seeds, water each one once a day for 10 days, then harvest.`,
    },
    iconSrc: fieldIcon("soil"),
    parent: "plots",
  };
}

// The Town News Board, docs/design/time.md.
export const NEWS_BOARD: MenuInfo = {
  name: "News Board",
  aboutLabel: "About the News Board",
  info: "The town notice board. The top post is always this month's blessing, a small bonus for everyone that changes with the real month.",
};

export const MARNIE: MenuInfo = {
  name: "Marnie McKeepsake",
  aboutLabel: "About Marnie McKeepsake",
  info: "A cheerful collector of curious critter keepsakes, Marnie loves the stories behind every find. She insists every bone has a funny story and keeps a tiny sweater knitted from Sasquatch fluff on display. Nobody has the heart to tell her it only has one sleeve.",
};

export const BATTLE: MenuInfo = {
  name: "Battle",
  aboutLabel: "About battles",
  info: "A friendly scuffle. Attack rolls a d4+1; if the enemy is still standing it hits back. Run gets away on a d20 of 11 or more. Win to get a keepsake for Marnie.",
};

/** A seasonal woodland's menu (docs/design/gathering.md). */
export function woodlandMenu(woodland: Woodland): PageConfig {
  const find = ITEMS.find((i) => i.id === woodland.discovery)!.name;
  return {
    info: {
      name: woodland.name,
      aboutLabel: `About ${woodland.name}`,
      info: `${woodland.about} Forage for 10 energy. Roll 51 or higher to find something: usually oak wood, sometimes a ${find}.`,
    },
    iconSrc: menuIcon(woodland.id),
    parent: "crossroads",
  };
}

// Gill McReel, docs/design/town.md.

export const GILL: MenuInfo = {
  name: "Gill McReel",
  aboutLabel: "About Gill McReel",
  info: "A jolly, slightly fish-smelling merchant who buys anything with fins. Gill claims to have caught a fish bigger than the town hall, though the story gets longer every time he tells it. Nobody knows what he does with all the fish he buys, and nobody really wants to ask.",
};

// Petunia McSprout, docs/design/town.md.

export const PETUNIA: MenuInfo = {
  name: "Petunia McSprout",
  aboutLabel: "About Petunia McSprout",
  info: "A cheerful, eccentric gardener who sells seeds and buys freshly harvested crops. Petunia talks to her plants, gives her pumpkins names, and insists that gossip helps vegetables grow faster. She has a suspicious amount of dirt in her pockets and considers Winter a personal insult.",
};

// Lola McLucky's casino, docs/design/casino.md (the bio is the user's).
export const LOLA_INFO: MenuInfo = {
  name: "Lola McLucky",
  aboutLabel: "About Lola McLucky",
  info: "Lola McLucky runs Peachyville's pocket-sized casino, where the lamps are warm, the cards are clean, and nobody is allowed to glare at the dice. She remembers every neighbor's favorite snack but routinely forgets where she put the key to the till. Lola claims luck is just good manners with sparkles on it. Secretly, she turns every chair one inch clockwise before opening because she is convinced the building prefers it that way.",
};
export const SLOTS_INFO: MenuInfo = {
  name: "Slots",
  aboutLabel: "About Slots",
  info: `Each spin costs ${balance.casino.playGold} Gold and ${balance.casino.playEnergy} energy. Three of a kind wins ${balance.casino.winGold} Gold. The reels win about half the time.`,
};
export const BLACKJACK_INFO: MenuInfo = {
  name: "Blackjack",
  aboutLabel: "About Blackjack",
  info: `Each hand costs ${balance.casino.playGold} Gold and ${balance.casino.playEnergy} energy. Get closer to 21 than the dealer without going over. Hit takes a card, Stand ends your turn; the dealer draws to ${balance.casino.dealerStandsOn}. Higher wins ${balance.casino.winGold} Gold; a tie goes to the dealer.`,
};

// Cavaliers, docs/design/dogs.md.
export const DOGS_INFO: MenuInfo = {
  name: "Dogs",
  aboutLabel: "About your dogs",
  info: "Your Cavaliers, each in its own bed. Once a day each one can go on an adventure for 5 energy and may bring back Oak Wood, Stone or a Trout. Your Ranching level helps them find something.",
};

export const SOURCE_CODE_URL = "https://github.com/BrandonDevMn/PeachyAcres";

export type Page = "crossroads" | "player" | "farm" | "peachyville" | "pond" | "gill" | "tunnel" | "rocky" | "petunia" | "woodland" | "timber" | "marnie" | "news" | "community" | "mailbox" | "plots" | "plot" | "walter" | "barns" | "barn" | "daisy" | "admin" | "admin-player" | "admin-log" | "coops" | "coop" | "lola" | "slots" | "blackjack" | "dogs" | "battle" | "inventory" | "profile" | "settings" | "info";

export interface PageConfig {
  info: MenuInfo;
  iconSrc: string;
  /** Where Back goes; only the Crossroads and a battle have none (SHELL-6). */
  parent?: Page;
}

export const PAGES: Record<Page, PageConfig> = {
  crossroads: { info: CROSSROADS, iconSrc: menuIcon("crossroads") },
  player: { info: PLAYER_PAGE, iconSrc: menuIcon("your-page"), parent: "crossroads" },
  // The farm menu takes its name and picture from the player's farm; see farmMenu().
  farm: { info: { name: "Your farm", aboutLabel: "About your farm", info: "" }, iconSrc: "", parent: "crossroads" },
  // The pond menu takes its name and picture from this season's pond (docs/design/gathering.md); see pondMenu().
  pond: { info: { name: "Pond", aboutLabel: "About the pond", info: "" }, iconSrc: "", parent: "crossroads" },
  gill: { info: GILL, iconSrc: personIcon("gill"), parent: "peachyville" },
  rocky: { info: ROCKY, iconSrc: personIcon("rocky"), parent: "peachyville" },
  petunia: { info: PETUNIA, iconSrc: personIcon("petunia"), parent: "peachyville" },
  // The tunnel menu takes its name and picture from this season's tunnel (docs/design/gathering.md); see tunnelMenu().
  tunnel: { info: { name: "Tunnel", aboutLabel: "About the tunnel", info: "" }, iconSrc: "", parent: "crossroads" },
  peachyville: { info: PEACHYVILLE, iconSrc: menuIcon("peachyville"), parent: "crossroads" },
  // docs/design/gathering.md: the woodland takes its name and picture from this season's woodland; see woodlandMenu().
  woodland: { info: { name: "Woodland", aboutLabel: "About the woodland", info: "" }, iconSrc: "", parent: "crossroads" },
  timber: { info: TIMBER, iconSrc: personIcon("timber"), parent: "peachyville" },
  marnie: { info: MARNIE, iconSrc: personIcon("marnie"), parent: "peachyville" }, // docs/design/town.md
  news: { info: NEWS_BOARD, iconSrc: menuIcon("news-board"), parent: "peachyville" }, // docs/design/time.md
  community: { info: BONNIE_INFO, iconSrc: personIcon("bonnie"), parent: "peachyville" }, // docs/design/community.md
  mailbox: { info: MAILBOX, iconSrc: menuIcon("mailbox"), parent: "farm" }, // docs/design/community.md
  plots: { info: PLOTS, iconSrc: fieldIcon("soil"), parent: "farm" }, // docs/design/farming.md
  walter: { info: WALTER, iconSrc: personIcon("walter"), parent: "peachyville" }, // docs/design/animals.md
  daisy: { info: DAISY, iconSrc: personIcon("daisy"), parent: "peachyville" }, // docs/design/animals.md
  lola: { info: LOLA_INFO, iconSrc: personIcon("lola"), parent: "peachyville" }, // docs/design/casino.md
  dogs: { info: DOGS_INFO, iconSrc: menuIcon("dogs"), parent: "farm" }, // docs/design/dogs.md
  slots: { info: SLOTS_INFO, iconSrc: menuIcon("slots"), parent: "lola" },
  blackjack: { info: BLACKJACK_INFO, iconSrc: menuIcon("blackjack"), parent: "lola" },
  // docs/design/admin.md: the admin panel, for admins only.
  admin: { info: ADMIN, iconSrc: menuIcon("admin"), parent: "player" }, // docs/design/admin.md: its own icon
  "admin-player": { info: { name: "Player", aboutLabel: "About this page", info: "One player's game data and Bag. Add or remove items below; every change is logged." }, iconSrc: menuIcon("settings"), parent: "admin" },
  "admin-log": { info: { name: "Recent changes", aboutLabel: "About Recent changes", info: "Every add and remove an admin has made, newest first. It can't be edited here." }, iconSrc: menuIcon("settings"), parent: "admin" },
  barns: { info: BARNS, iconSrc: menuIcon("barns"), parent: "farm" }, // docs/design/animals.md
  coops: { info: COOPS_INFO, iconSrc: menuIcon("coops"), parent: "farm" }, // docs/design/animals.md
  coop: { info: { name: "Coop", aboutLabel: "About this coop", info: "" }, iconSrc: menuIcon("coops"), parent: "coops" },
  // docs/design/animals.md: a barn takes its name from its number; see barnMenu().
  barn: { info: { name: "Barn", aboutLabel: "About this barn", info: "" }, iconSrc: menuIcon("barns"), parent: "barns" },
  // docs/design/farming.md: a plot takes its name from its number; see plotMenu().
  plot: { info: { name: "Plot", aboutLabel: "About this plot", info: "" }, iconSrc: fieldIcon("soil"), parent: "plots" },
  // docs/design/combat.md: no back button; a battle ends by winning, running or losing.
  battle: { info: BATTLE, iconSrc: menuIcon("crossroads") },
  inventory: { info: INVENTORY, iconSrc: menuIcon("inventory"), parent: "crossroads" },
  profile: { info: PROFILE, iconSrc: menuIcon("profile"), parent: "player" },
  settings: { info: SETTINGS, iconSrc: menuIcon("settings"), parent: "player" },
  info: { info: INFO, iconSrc: menuIcon("settings"), parent: "settings" },
};

/** The farm menu, named after the player's farm (SHELL-7). */
export function farmMenu(farm: { name: string; iconSrc: string }): PageConfig {
  return {
    info: {
      name: farm.name,
      aboutLabel: "About your farm",
      info: `${farm.name} is your farm. Sleep here to get your energy and health back. Soon you will plant, water and harvest here.`,
    },
    iconSrc: farm.iconSrc,
    parent: "crossroads",
  };
}

/** How the back button to each parent reads (SHELL-2). */
export const BACK_TO: Partial<Record<Page, { name: string; description: string; ariaLabel: string }>> = {
  crossroads: { name: "Crossroads", description: "Back to the main menu", ariaLabel: "Back to the Crossroads" },
  player: { name: "Your page", description: "Back to your page", ariaLabel: "Back to your page" },
  settings: { name: "Settings", description: "Back to settings", ariaLabel: "Back to settings" },
  peachyville: { name: "Peachyville", description: "Back to town", ariaLabel: "Back to Peachyville" },
  farm: { name: "Your farm", description: "Back to your farm", ariaLabel: "Back to your farm" }, // docs/design/community.md
  plots: { name: "Plots", description: "Back to your plots", ariaLabel: "Back to Plots" }, // docs/design/farming.md
  barns: { name: "Barns", description: "Back to your barns", ariaLabel: "Back to Barns" }, // docs/design/animals.md
  admin: { name: "Admin", description: "Back to the players", ariaLabel: "Back to Admin" }, // docs/design/admin.md
  coops: { name: "Coops", description: "Back to your coops", ariaLabel: "Back to Coops" }, // docs/design/animals.md
  lola: { name: "Lola McLucky", description: "Back to the casino", ariaLabel: "Back to Lola McLucky" }, // docs/design/casino.md
};
