// Menu screens and their pop-up texts, docs/specs/005-menus-crossroads.md and
// docs/specs/006-player-page-menu-info.md. Change the spec before changing the wording.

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
