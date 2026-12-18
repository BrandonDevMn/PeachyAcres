import { menuIcon } from "./icons";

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
  info: "Places to fish. Each cast costs 10 energy, and you need a fishing pole. More spots are coming soon.",
};

export const TROUT_POND: MenuInfo = {
  name: "Trout pond",
  aboutLabel: "About the Trout pond",
  info: "Cast a line for 10 energy. Roll 51 or higher and you catch a trout.",
};

export const SOURCE_CODE_URL = "https://github.com/BrandonDevMn/PeachyAcres";

export type Page = "crossroads" | "player" | "farm" | "peachyville" | "fishing" | "trout-pond" | "inventory" | "profile" | "settings" | "info";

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
  "trout-pond": { info: TROUT_POND, iconSrc: menuIcon("trout-pond"), parent: "fishing" },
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
      info: `${farm.name} is your farm. Soon you will plant, water and harvest here.`,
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
};
