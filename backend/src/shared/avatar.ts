// The avatar's colors and what it wears, docs/ux/avatar.md. Looks only: they change nothing in the game (AVATAR-8), so they aren't in
// balance.ts. The colors, their names and the default are Claude's picks, approved by the user (2026-12-25).

/** Its shadow, its main color (the swatch) and its light. */
export type Shades = readonly [shadow: string, main: string, light: string];
export interface AvatarColor {
  id: string;
  name: string;
  shades: Shades;
}

export const AVATAR_PARTS = ["skin", "hair", "eyes"] as const;
export type AvatarPart = (typeof AVATAR_PARTS)[number];
/** The whole outfit, saved as one thing (AVATAR-7): the colors and what's worn, by id. A new slot is a new field with a default. */
export type Avatar = Record<AvatarPart, string> & {
  headwear: string;
  /** AVATAR-20: show the armor in use over the clothes. */
  showArmor: boolean;
};

/** AVATAR-4: every color there is. An id is saved with a player, so never remove or rename one. */
export const AVATAR_COLORS: Record<AvatarPart, readonly AvatarColor[]> = {
  skin: [
    { id: "porcelain", name: "Porcelain", shades: ["#dba08c", "#fbdcc8", "#fff0e6"] },
    { id: "peach", name: "Peach", shades: ["#d9967a", "#f8cfae", "#ffe6cf"] },
    { id: "honey", name: "Honey", shades: ["#c5854f", "#ecb981", "#fbd6a8"] },
    { id: "tan", name: "Tan", shades: ["#a9693f", "#d99b66", "#efbd8b"] },
    { id: "caramel", name: "Caramel", shades: ["#87502c", "#bd7f4d", "#dba271"] },
    { id: "brown", name: "Brown", shades: ["#64371f", "#96603d", "#b98058"] },
    { id: "umber", name: "Umber", shades: ["#472716", "#74472e", "#97654a"] },
    { id: "deep", name: "Deep", shades: ["#2e1810", "#5c3828", "#85584a"] },
  ],
  hair: [
    { id: "black", name: "Black", shades: ["#1d1a24", "#38333f", "#5a5364"] },
    { id: "dark-brown", name: "Dark brown", shades: ["#2e1a12", "#523222", "#775038"] },
    { id: "brown", name: "Brown", shades: ["#4a2a1a", "#7a4a2b", "#a56d42"] },
    { id: "auburn", name: "Auburn", shades: ["#5a2015", "#8f3a24", "#b85c3c"] },
    { id: "red", name: "Red", shades: ["#8c2f16", "#c9502a", "#ec7e4a"] },
    { id: "blonde", name: "Blonde", shades: ["#b17a25", "#e8bd55", "#fbe08c"] },
    { id: "platinum", name: "Platinum", shades: ["#b9a27a", "#ebdcb8", "#fbf4de"] },
    { id: "silver", name: "Silver", shades: ["#7f7f90", "#bdbdca", "#ececf2"] },
    { id: "pink", name: "Pink", shades: ["#b04474", "#ee86ac", "#ffc0d6"] },
    { id: "lilac", name: "Lilac", shades: ["#6d4f9c", "#a988d4", "#d2bcef"] },
    { id: "blue", name: "Blue", shades: ["#244f8c", "#4a8acb", "#8cbfee"] },
    { id: "green", name: "Green", shades: ["#2c6148", "#569a70", "#93c99f"] },
  ],
  eyes: [
    { id: "dark-brown", name: "Dark brown", shades: ["#1f100a", "#48291a", "#6d4630"] },
    { id: "brown", name: "Brown", shades: ["#3c2110", "#7d4c28", "#a5713f"] },
    { id: "amber", name: "Amber", shades: ["#7a4510", "#c8822a", "#eab458"] },
    { id: "green", name: "Green", shades: ["#1c4527", "#3f8f4c", "#70b970"] },
    { id: "blue", name: "Blue", shades: ["#17355f", "#3578c0", "#66a8e6"] },
    { id: "gray", name: "Gray", shades: ["#363d48", "#6f7b8a", "#9aa6b4"] },
    { id: "violet", name: "Violet", shades: ["#3f2468", "#7a4fb5", "#a985da"] },
    { id: "rose", name: "Rose", shades: ["#6e1f3c", "#b84a70", "#dd86a2"] },
  ],
};

/** AVATAR-19: a hat sits on the hair; a mask replaces the whole head. */
export interface Headwear {
  id: string;
  name: string;
  kind: "none" | "hat" | "mask";
}

/** Free for everyone, and nothing to unlock. An id is saved with a player, so never rename one. */
export const HEADWEAR: readonly Headwear[] = [
  { id: "none", name: "None", kind: "none" },
  { id: "straw-hat", name: "Straw hat", kind: "hat" },
  { id: "jack-o-lantern", name: "Jack-o'-lantern", kind: "mask" },
];
export const headwearOf = (id: string): Headwear => HEADWEAR.find((h) => h.id === id) ?? HEADWEAR[0]!;

/** AVATAR-6: a farmer who has never saved one. */
export const DEFAULT_AVATAR: Avatar = { skin: "tan", hair: "brown", eyes: "brown", headwear: "none", showArmor: true };

const isColor = (part: AvatarPart, id: unknown): boolean => AVATAR_COLORS[part].some((c) => c.id === id);
type Loose = { [K in keyof Avatar]?: unknown };

/** What's saved, whatever its age: anything missing or no longer on its list is the default's. */
export function wholeAvatar(saved: Loose, otherwise: Avatar = DEFAULT_AVATAR): Avatar {
  const colors = Object.fromEntries(AVATAR_PARTS.map((part) => [part, isColor(part, saved[part]) ? saved[part] : otherwise[part]])) as Record<AvatarPart, string>;
  return {
    ...colors,
    headwear: HEADWEAR.some((h) => h.id === saved.headwear) ? (saved.headwear as string) : otherwise.headwear,
    showArmor: typeof saved.showArmor === "boolean" ? saved.showArmor : otherwise.showArmor,
  };
}

/** AVATAR-7: what may be saved: all three colors, and headwear and armor when they're sent (pages from before them don't). */
export function isAvatar(value: unknown): value is Record<AvatarPart, string> & Partial<Avatar> {
  if (typeof value !== "object" || value === null) return false;
  const { headwear, showArmor, ...colors } = value as Loose;
  return (
    AVATAR_PARTS.every((part) => isColor(part, colors[part])) &&
    (headwear === undefined || HEADWEAR.some((h) => h.id === headwear)) &&
    (showArmor === undefined || typeof showArmor === "boolean")
  );
}
