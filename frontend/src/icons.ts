import { FARM_ICONS } from "@shared/farm-icons";
import { ICON_IDS } from "@shared/icons";
import { ITEMS } from "@shared/items";

// Every in-game icon, docs/specs/012-pixel-icons.md. Each id is a 48 x 48 pixel-art PNG in
// /icons/<id>.png, built by frontend/scripts/make-pixel-icons.py. Screens ask for icons by id.

export const MENU_ICONS = ["crossroads", "peachyville", "your-page", "inventory", "profile", "settings"] as const;
export type MenuIcon = (typeof MENU_ICONS)[number];

export type IconName =
  | `menu-${MenuIcon}`
  | `item-${(typeof ITEMS)[number]["id"]}`
  | `farm-${(typeof FARM_ICONS)[number]["id"]}`
  | `character-${(typeof ICON_IDS)[number]}`;

/** Every icon the game uses. A test checks each has its file, and that there are no extras. */
export const ALL_ICONS: readonly string[] = [
  ...MENU_ICONS.map((id) => `menu-${id}`),
  ...ITEMS.map(({ id }) => `item-${id}`),
  ...FARM_ICONS.map(({ id }) => `farm-${id}`),
  ...ICON_IDS.map((id) => `character-${id}`),
];

export function iconSrc(name: IconName): string {
  return `/icons/${name}.png`;
}

/** Icon ids that come from the server or shared lists as plain strings. */
export const menuIcon = (id: MenuIcon) => iconSrc(`menu-${id}`);
export const itemIcon = (id: string) => `/icons/item-${id}.png`;
export const farmIcon = (id: string) => `/icons/farm-${id}.png`;
export const characterIcon = (id: string) => `/icons/character-${id}.png`;
