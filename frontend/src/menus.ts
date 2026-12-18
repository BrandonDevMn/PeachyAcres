// Menu screens and their pop-up texts, docs/specs/005-menus-crossroads.md,
// docs/specs/006-player-page-menu-info.md and docs/specs/007-peachyville.md. Change the spec before changing the wording.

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

export type Page = "crossroads" | "player" | "peachyville" | "inventory";

export interface PageConfig {
  info: MenuInfo;
  iconSrc: string;
  /** Where the back row goes; the Crossroads has none. */
  parent?: Page;
}

export const PAGES: Record<Page, PageConfig> = {
  crossroads: { info: CROSSROADS, iconSrc: "/menus/crossroads.png" },
  player: { info: PLAYER_PAGE, iconSrc: "/menus/your-page.png", parent: "crossroads" },
  peachyville: { info: PEACHYVILLE, iconSrc: "/menus/peachyville.png", parent: "crossroads" },
  inventory: { info: INVENTORY, iconSrc: "/menus/inventory.png", parent: "player" },
};

/** How a back row to each parent reads (spec 006 changes, spec 008 rule 5). */
export const BACK_TO: Partial<Record<Page, { name: string; description: string; ariaLabel: string }>> = {
  crossroads: { name: "Crossroads", description: "Back to the main menu", ariaLabel: "Back to the Crossroads" },
  player: { name: "Your page", description: "Back to your page", ariaLabel: "Back to your page" },
};
