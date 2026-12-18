import { FARM_ICONS } from "@shared/farm-icons";
import { ICON_IDS } from "@shared/icons";
import { ITEMS } from "@shared/items";

// Every in-game icon, docs/specs/012-pixel-icons.md. Each id is a 48 x 48 pixel-art PNG in
// /icons/<id>.png, built by frontend/scripts/make-pixel-icons.py. Screens ask for icons by id.

export const MENU_ICONS = ["crossroads", "peachyville", "your-page", "inventory", "profile", "settings"] as const;
export type MenuIcon = (typeof MENU_ICONS)[number];

/** Energy and health, docs/specs/018-energy-health.md. */
export const STAT_ICONS = ["energy", "health"] as const;
export type StatIcon = (typeof STAT_ICONS)[number];

/** The months, docs/specs/019-calendar.md. */
export const MONTH_ICONS = ["sprong", "soomer", "fumble", "winturr"] as const;
export type MonthIcon = (typeof MONTH_ICONS)[number];

export type IconName =
  | `menu-${MenuIcon}`
  | `stat-${StatIcon}`
  | `month-${MonthIcon}`
  | `item-${(typeof ITEMS)[number]["id"]}`
  | `farm-${(typeof FARM_ICONS)[number]["id"]}`
  | `character-${(typeof ICON_IDS)[number]}`;

/** Every icon the game uses. A test checks each has its file, and that there are no extras. */
export const ALL_ICONS: readonly string[] = [
  ...MENU_ICONS.map((id) => `menu-${id}`),
  ...STAT_ICONS.map((id) => `stat-${id}`),
  ...MONTH_ICONS.map((id) => `month-${id}`),
  ...ITEMS.map(({ id }) => `item-${id}`),
  ...FARM_ICONS.map(({ id }) => `farm-${id}`),
  ...ICON_IDS.map((id) => `character-${id}`),
];

export function iconSrc(name: IconName): string {
  return `/icons/${name}.png`;
}

/** Icon ids that come from the server or shared lists as plain strings. */
export const menuIcon = (id: MenuIcon) => iconSrc(`menu-${id}`);
export const monthIcon = (id: MonthIcon) => iconSrc(`month-${id}`);
export const statIcon = (id: StatIcon) => iconSrc(`stat-${id}`);
export const itemIcon = (id: string) => `/icons/item-${id}.png`;
export const farmIcon = (id: string) => `/icons/farm-${id}.png`;
export const characterIcon = (id: string) => `/icons/character-${id}.png`;
