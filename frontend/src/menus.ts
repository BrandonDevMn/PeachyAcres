import { ITEMS } from "@shared/items";
import type { Pond } from "@shared/ponds";
import type { Tunnel } from "@shared/tunnels";
import { menuIcon, personIcon } from "./icons";

// Menu screens and their pop-up texts, docs/specs/005-menus-crossroads.md,
// docs/specs/006-player-page-menu-info.md, 007-peachyville.md, 008-inventory.md and 009-settings.md. Change the spec before changing the wording.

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
  info: "Peachyville is the town down the road from your farm. Soon you will shop, trade and meet your neighbours here.",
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

// Fishing, docs/specs/020-fishing.md.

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

/** A seasonal tunnel's menu (spec 025 rule 3). */
export function tunnelMenu(tunnel: Tunnel): PageConfig {
  const jewel = ITEMS.find((i) => i.id === tunnel.jewel)!.name;
  return {
    info: {
      name: tunnel.name,
      aboutLabel: `About ${tunnel.name}`,
      info: `${tunnel.about} Swing for 10 energy. Roll 51 or higher to find something: usually stone, sometimes a ${jewel}.`,
    },
    iconSrc: menuIcon(tunnel.id),
    parent: "mining",
  };
}

/** A seasonal pond's menu (spec 021 rule 2). */
export function pondMenu(pond: Pond): PageConfig {
  const fish = ITEMS.find((i) => i.id === pond.fish)!.name;
  return {
    info: {
      name: pond.name,
      aboutLabel: `About ${pond.name}`,
      info: `Cast a line for 10 energy. Roll 51 or higher to catch a fish: usually a trout, sometimes a ${fish}.`,
    },
    iconSrc: menuIcon(pond.id),
    parent: "fishing",
  };
}

// Gill McReel, docs/specs/023-gill-mcreel.md.

export const GILL: MenuInfo = {
  name: "Gill McReel",
  aboutLabel: "About Gill McReel",
  info: "A jolly, slightly fish-smelling merchant who buys anything with fins. Gill claims to have caught a fish bigger than the town hall, though the story gets longer every time he tells it. Nobody knows what he does with all the fish he buys, and nobody really wants to ask.",
};

// Petunia McSprout, docs/specs/030-petunia-mcsprout.md.

export const PETUNIA: MenuInfo = {
  name: "Petunia McSprout",
  aboutLabel: "About Petunia McSprout",
  info: "A cheerful, eccentric gardener who sells seeds and buys freshly harvested crops. Petunia talks to her plants, gives her pumpkins names, and insists that gossip helps vegetables grow faster. She has a suspicious amount of dirt in her pockets and considers Winturr a personal insult.",
};

export const SOURCE_CODE_URL = "https://github.com/BrandonDevMn/PeachyAcres";

export type Page = "crossroads" | "player" | "farm" | "peachyville" | "fishing" | "pond" | "gill" | "mining" | "tunnel" | "rocky" | "petunia" | "inventory" | "profile" | "settings" | "info";

export interface PageConfig {
  info: MenuInfo;
  iconSrc: string;
  /** Where the back row goes; the Crossroads has none. */
  parent?: Page;
}

export const PAGES: Record<Page, PageConfig> = {
  crossroads: { info: CROSSROADS, iconSrc: menuIcon("crossroads") },
  player: { info: PLAYER_PAGE, iconSrc: menuIcon("your-page"), parent: "crossroads" },
  // The farm menu takes its name and picture from the player's farm (spec 017); see farmMenu().
  farm: { info: { name: "Your farm", aboutLabel: "About your farm", info: "" }, iconSrc: "", parent: "crossroads" },
  fishing: { info: FISHING, iconSrc: menuIcon("fishing"), parent: "crossroads" },
  // The pond menu takes its name and picture from this season's pond (spec 021); see pondMenu().
  pond: { info: { name: "Pond", aboutLabel: "About the pond", info: "" }, iconSrc: "", parent: "fishing" },
  gill: { info: GILL, iconSrc: personIcon("gill"), parent: "peachyville" },
  rocky: { info: ROCKY, iconSrc: personIcon("rocky"), parent: "peachyville" },
  petunia: { info: PETUNIA, iconSrc: personIcon("petunia"), parent: "peachyville" },
  mining: { info: MINING, iconSrc: menuIcon("mining"), parent: "crossroads" },
  // The tunnel menu takes its name and picture from this season's tunnel (spec 025); see tunnelMenu().
  tunnel: { info: { name: "Tunnel", aboutLabel: "About the tunnel", info: "" }, iconSrc: "", parent: "mining" },
  peachyville: { info: PEACHYVILLE, iconSrc: menuIcon("peachyville"), parent: "crossroads" },
  inventory: { info: INVENTORY, iconSrc: menuIcon("inventory"), parent: "player" },
  profile: { info: PROFILE, iconSrc: menuIcon("profile"), parent: "player" },
  settings: { info: SETTINGS, iconSrc: menuIcon("settings"), parent: "player" },
  info: { info: INFO, iconSrc: menuIcon("settings"), parent: "settings" },
};

/** The farm menu, named after the player's farm (spec 017 rules 2 and 3). */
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

/** How a back row to each parent reads (spec 006 changes, spec 008 rule 5). */
export const BACK_TO: Partial<Record<Page, { name: string; description: string; ariaLabel: string }>> = {
  crossroads: { name: "Crossroads", description: "Back to the main menu", ariaLabel: "Back to the Crossroads" },
  player: { name: "Your page", description: "Back to your page", ariaLabel: "Back to your page" },
  settings: { name: "Settings", description: "Back to settings", ariaLabel: "Back to settings" },
  fishing: { name: "Go fishing", description: "Back to the fishing spots", ariaLabel: "Back to Go fishing" },
  peachyville: { name: "Peachyville", description: "Back to town", ariaLabel: "Back to Peachyville" },
  mining: { name: "Go mining", description: "Back to the tunnels", ariaLabel: "Back to Go mining" },
};
