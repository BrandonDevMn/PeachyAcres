import type { Month } from "./types";

// The avatar: its colors and everything it can wear, docs/ux/avatar.md. Looks only: they change nothing in the game (AVATAR-8), so they
// aren't in balance.ts. The colors, the names and the default are Claude's picks, approved by the user (2026-12-25).

/** Its shadow, its main color (the swatch) and its light. */
export type Shades = readonly [shadow: string, main: string, light: string];
export interface AvatarColor {
  id: string;
  name: string;
  shades: Shades;
}

const SKIN: readonly AvatarColor[] = [
  { id: "porcelain", name: "Porcelain", shades: ["#dba08c", "#fbdcc8", "#fff0e6"] },
  { id: "peach", name: "Peach", shades: ["#d9967a", "#f8cfae", "#ffe6cf"] },
  { id: "honey", name: "Honey", shades: ["#c5854f", "#ecb981", "#fbd6a8"] },
  { id: "tan", name: "Tan", shades: ["#a9693f", "#d99b66", "#efbd8b"] },
  { id: "caramel", name: "Caramel", shades: ["#87502c", "#bd7f4d", "#dba271"] },
  { id: "brown", name: "Brown", shades: ["#64371f", "#96603d", "#b98058"] },
  { id: "umber", name: "Umber", shades: ["#472716", "#74472e", "#97654a"] },
  { id: "deep", name: "Deep", shades: ["#2e1810", "#5c3828", "#85584a"] },
];
const HAIR: readonly AvatarColor[] = [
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
  { id: "white", name: "White", shades: ["#a9a4b0", "#e6e2e6", "#ffffff"] },
  { id: "ginger", name: "Ginger", shades: ["#9c3f14", "#dd6a26", "#f79a52"] },
  { id: "copper", name: "Copper", shades: ["#6a2f14", "#a4552a", "#cc7f4a"] },
  { id: "crimson", name: "Crimson", shades: ["#5e1226", "#a52a41", "#d4566a"] },
  { id: "ash-brown", name: "Ash brown", shades: ["#6b4a30", "#a37a52", "#cfa77c"] },
  { id: "graying", name: "Graying", shades: ["#4f3826", "#84634a", "#b3927a"] },
];
const EYES: readonly AvatarColor[] = [
  { id: "dark-brown", name: "Dark brown", shades: ["#1f100a", "#48291a", "#6d4630"] },
  { id: "brown", name: "Brown", shades: ["#3c2110", "#7d4c28", "#a5713f"] },
  { id: "amber", name: "Amber", shades: ["#7a4510", "#c8822a", "#eab458"] },
  { id: "green", name: "Green", shades: ["#1c4527", "#3f8f4c", "#70b970"] },
  { id: "blue", name: "Blue", shades: ["#17355f", "#3578c0", "#66a8e6"] },
  { id: "gray", name: "Gray", shades: ["#363d48", "#6f7b8a", "#9aa6b4"] },
  { id: "violet", name: "Violet", shades: ["#3f2468", "#7a4fb5", "#a985da"] },
  { id: "rose", name: "Rose", shades: ["#6e1f3c", "#b84a70", "#dd86a2"] },
];
/** Clothes and scarves all share these. */
const CLOTH: readonly AvatarColor[] = [
  { id: "peach", name: "Peach", shades: ["#ad5824", "#fba258", "#fcdb93"] },
  { id: "yellow", name: "Yellow", shades: ["#b97a10", "#f2bd1c", "#ffe066"] },
  { id: "mustard", name: "Mustard", shades: ["#8a5a14", "#cf952f", "#eebf62"] },
  { id: "red", name: "Red", shades: ["#7a1a14", "#c23a2a", "#e8705a"] },
  { id: "burgundy", name: "Burgundy", shades: ["#451222", "#7a2740", "#a84e66"] },
  { id: "pink", name: "Pink", shades: ["#b04474", "#ee86ac", "#ffc0d6"] },
  { id: "rose", name: "Rose", shades: ["#7c2f40", "#b9566a", "#dd8796"] },
  { id: "purple", name: "Purple", shades: ["#4a1c66", "#8436a8", "#b169d0"] },
  { id: "navy", name: "Navy", shades: ["#1e2347", "#3a4279", "#626cab"] },
  { id: "blue", name: "Blue", shades: ["#244f8c", "#4a8acb", "#8cbfee"] },
  { id: "denim", name: "Denim", shades: ["#323445", "#4a5d81", "#617698"] },
  { id: "teal", name: "Teal", shades: ["#17403f", "#2c6a67", "#54948e"] },
  { id: "green", name: "Leaf green", shades: ["#2c4a1e", "#557d31", "#85a955"] },
  { id: "pine", name: "Pine green", shades: ["#16301d", "#2c5434", "#4e7a55"] },
  { id: "olive", name: "Olive", shades: ["#3f4220", "#6d7038", "#989a5b"] },
  { id: "cream", name: "Cream", shades: ["#a98f68", "#dcc69c", "#f6e8c8"] },
  { id: "tan", name: "Tan", shades: ["#7d5f3a", "#b8935c", "#d9b981"] },
  { id: "saddle", name: "Saddle", shades: ["#723e16", "#a46020", "#eda23d"] },
  { id: "leather", name: "Leather", shades: ["#5c2e14", "#96532a", "#c17d47"] },
  { id: "chestnut", name: "Chestnut", shades: ["#3c2417", "#6b4530", "#946a4c"] },
  { id: "dark-brown", name: "Dark brown", shades: ["#2a1812", "#4c2f22", "#735039"] },
  { id: "white", name: "White", shades: ["#a9a4b0", "#e6e2e6", "#ffffff"] },
  { id: "gray", name: "Gray", shades: ["#4b4c58", "#7d7f8e", "#abadb9"] },
  { id: "black", name: "Black", shades: ["#17161d", "#33323e", "#585667"] },
];

/** AVATAR-4: what each color may be. An id is saved with a player, so never remove or rename one. */
export const AVATAR_COLORS = { skin: SKIN, hair: HAIR, eyes: EYES, beardColor: HAIR, headwearColor: CLOTH, glassesColor: CLOTH, scarfColor: CLOTH, topColor: CLOTH, bottomsColor: CLOTH, shoesColor: CLOTH } as const;
export type ColorOf = keyof typeof AVATAR_COLORS;

/** TOWN-9: clothes come in sets, like fish: Core all year, a season's only in it. A new season's set is a line here. */
export const CLOTHES_SETS = { core: "all year" } as const satisfies Record<string, Month | "all year">;
export type ClothesSet = keyof typeof CLOTHES_SETS;

/** Something to wear, or a haircut or beard. Its pictures are `<slot>/<id>` (scripts/make-avatar.py, scripts/make-headwear.py). */
export interface Wearable {
  id: string;
  name: string;
  /** AVATAR-30: the color it comes in, from CLOTH; none for hair and beards. */
  color?: string;
  /** TOWN-9: null for one that's in no set, so not for sale. Core when not said. */
  set?: ClothesSet | null;
  /** AVATAR-19: a hat sits on the hair, `over` lies on it and hides nothing, and a mask replaces the whole head. */
  kind?: "hat" | "over" | "mask";
  /** Overalls: over the shirt. */
  bib?: true;
  /** Down to the shoes: no ankles, and over them. */
  long?: true;
  skirt?: true;
  /** Boots that go over trousers. */
  tall?: true;
}

/**
 * AVATAR-21, AVATAR-26: haircuts and beards, free for everyone, and every piece of clothing, each an item with the same id (shared/items.ts).
 * AVATAR-26: no two have the same shape, as each can be any color. An id is saved with a player, so never remove or rename one.
 */
export const WARDROBE = {
  haircut: [
    { id: "tousled", name: "Tousled" },
    { id: "bob", name: "Bob" },
    { id: "short", name: "Short" },
    { id: "shaggy", name: "Shaggy" },
    { id: "wavy", name: "Wavy" },
    { id: "curls", name: "Big curls" },
    { id: "short-curls", name: "Short curls" },
    { id: "ponytail", name: "Ponytail" },
    { id: "braids", name: "Braids" },
    { id: "bun", name: "Messy bun" },
    { id: "updo", name: "Updo" },
    { id: "wild", name: "Wild" },
    { id: "swept-back", name: "Swept back" },
  ],
  beard: [
    { id: "none", name: "None" },
    { id: "fisherman", name: "Fisherman" },
    { id: "full", name: "Full" },
    { id: "scruffy", name: "Scruffy" },
    { id: "trimmed", name: "Trimmed" },
  ],
  headwear: [
    { id: "none", name: "None" },
    { id: "straw-hat", name: "Straw Hat", color: "mustard", kind: "hat" },
    { id: "rain-hat", name: "Rain Hat", color: "yellow", kind: "hat" },
    { id: "wizard-hat", name: "Wizard Hat", color: "olive", kind: "hat" },
    { id: "aviator-cap", name: "Aviator Cap", color: "leather", kind: "hat" },
    { id: "captains-cap", name: "Captain's Cap", color: "navy", kind: "hat" },
    { id: "goggles", name: "Goggles", color: "mustard", kind: "over" },
    { id: "jack-o-lantern", name: "Jack-o'-lantern", color: "peach", kind: "mask", set: null },
  ],
  glasses: [
    { id: "none", name: "None" },
    { id: "round-glasses", name: "Round Glasses", color: "leather" },
    { id: "honeycomb-frames", name: "Honeycomb Frames", color: "mustard" },
  ],
  scarf: [
    { id: "none", name: "None" },
    { id: "scarf", name: "Scarf", color: "purple" },
  ],
  top: [
    { id: "plaid-shirt", name: "Plaid Shirt", color: "peach" },
    { id: "plain-shirt", name: "Plain Shirt", color: "white" },
    { id: "raincoat", name: "Raincoat", color: "yellow" },
    { id: "tweed-waistcoat", name: "Tweed Waistcoat", color: "chestnut" },
    { id: "garden-apron", name: "Garden Apron", color: "green" },
    { id: "work-vest", name: "Work Vest", color: "leather" },
    { id: "explorers-vest", name: "Explorer's Vest", color: "leather" },
    { id: "wizards-coat", name: "Wizard's Coat", color: "teal" },
    { id: "farm-vest", name: "Farm Vest", color: "leather" },
    { id: "dealers-waistcoat", name: "Dealer's Waistcoat", color: "pine" },
    { id: "embroidered-vest", name: "Embroidered Vest", color: "olive" },
    { id: "cardigan", name: "Cardigan", color: "teal" },
    { id: "captains-waistcoat", name: "Captain's Waistcoat", color: "navy" },
    { id: "button-up-bloom-jacket", name: "Button-Up Bloom Jacket", color: "teal" },
  ],
  bottoms: [
    { id: "overalls", name: "Overalls", color: "denim", bib: true },
    { id: "jeans", name: "Jeans", color: "denim" },
    { id: "patched-trousers", name: "Patched Trousers", color: "gray" },
    { id: "cargo-trousers", name: "Cargo Trousers", color: "olive" },
    { id: "riding-trousers", name: "Riding Trousers", color: "cream" },
    { id: "slim-trousers", name: "Slim Trousers", color: "black", long: true },
    { id: "smart-trousers", name: "Smart Trousers", color: "cream", long: true },
    { id: "pleated-skirt", name: "Pleated Skirt", color: "burgundy", skirt: true },
    { id: "long-skirt", name: "Long Skirt", color: "mustard", long: true, skirt: true },
  ],
  shoes: [
    { id: "boots", name: "Boots", color: "saddle" },
    { id: "sneakers", name: "Sneakers", color: "red" },
    { id: "rubber-boots", name: "Rubber Boots", color: "pine", tall: true },
    { id: "lace-ups", name: "Lace-ups", color: "dark-brown" },
    { id: "clogs", name: "Clogs", color: "leather" },
    { id: "buckled-boots", name: "Buckled Boots", color: "dark-brown" },
    { id: "curly-shoes", name: "Curly Shoes", color: "leather" },
    { id: "riding-boots", name: "Riding Boots", color: "dark-brown", tall: true },
    { id: "buckled-shoes", name: "Buckled Shoes", color: "leather" },
    { id: "berry-step-loafers", name: "Berry Step Loafers", color: "burgundy" },
  ],
} as const satisfies Record<string, readonly Wearable[]>;
export type Slot = keyof typeof WARDROBE;

/** The slots that hold items (AVATAR-26). The others are the body's. */
export const CLOTHES_SLOTS = ["headwear", "top", "bottoms", "shoes", "glasses", "scarf"] as const satisfies readonly Slot[];
export type ClothesSlot = (typeof CLOTHES_SLOTS)[number];
export type ClothesId = Exclude<(typeof WARDROBE)[ClothesSlot][number]["id"], "none">;
export interface Clothes extends Wearable {
  id: ClothesId;
  slot: ClothesSlot;
  color: string;
  set: ClothesSet | null;
}
export const CLOTHES: readonly Clothes[] = CLOTHES_SLOTS.flatMap((slot) => (WARDROBE[slot] as readonly Wearable[]).filter((w) => w.id !== "none").map((w) => ({ set: "core", ...w, slot }) as Clothes));
/** TOWN-9: what's for sale in a month. */
export const clothesFor = (month: Month): Clothes[] => CLOTHES.filter(({ set }) => set && ([month, "all year"] as string[]).includes(CLOTHES_SETS[set]));
export const clothesOf = (id: string): Clothes | null => CLOTHES.find((w) => w.id === id) ?? null;

/** The whole outfit, saved as one thing (AVATAR-7): an id for every color and every slot. A new one is a new field with a default. */
export type Avatar = Record<ColorOf, string> &
  Record<Slot, string> & {
    /** AVATAR-20: show the armor in use over the clothes. */
    showArmor: boolean;
    /** AVATAR-30: the color picked for each piece, by its id; none for one in the color it comes in. Each slot's color is read from here. */
    dyes: Dyes;
  };
export type Dyes = Partial<Record<ClothesId, string>>;

/** AVATAR-6, AVATAR-27: a farmer who has never saved one, in the clothes everyone starts with. */
export const DEFAULT_AVATAR: Avatar = {
  skin: "tan",
  hair: "brown",
  eyes: "brown",
  haircut: "tousled",
  beard: "none",
  beardColor: "brown",
  headwear: "none",
  headwearColor: "mustard",
  glasses: "none",
  glassesColor: "leather",
  scarf: "none",
  scarfColor: "purple",
  top: "plaid-shirt",
  topColor: "peach",
  bottoms: "overalls",
  bottomsColor: "denim",
  shoes: "boots",
  shoesColor: "saddle",
  showArmor: true,
  dyes: {},
};

/** AVATAR-27. */
export const STARTER_CLOTHES = ["plaid-shirt", "overalls", "boots"] as const satisfies readonly ClothesId[];

const listOf = (field: string): readonly { id: string }[] | null =>
  field in AVATAR_COLORS ? AVATAR_COLORS[field as ColorOf] : field in WARDROBE ? WARDROBE[field as Slot] : null;
const isDye = ([id, color]: [string, unknown]): boolean => !!clothesOf(id) && CLOTH.some((c) => c.id === color);
const isDyes = (value: unknown): value is object => typeof value === "object" && value !== null && !Array.isArray(value);
const fits = (field: string, value: unknown): boolean => (field === "showArmor" ? typeof value === "boolean" : field === "dyes" ? isDyes(value) && Object.entries(value).every(isDye) : !!listOf(field)?.some((x) => x.id === value));
const FIELDS = Object.keys(DEFAULT_AVATAR) as (keyof Avatar)[];

/** AVATAR-2: what the Avatar tab changes, and setup starts with. */
export const BODY_FIELDS = ["skin", "eyes", "haircut", "hair", "beard", "beardColor"] as const satisfies readonly (keyof Avatar)[];

/** What's worn in a slot. */
export const worn = (slot: Slot, id: string): Wearable => (WARDROBE[slot] as readonly Wearable[]).find((w) => w.id === id) ?? WARDROBE[slot][0];
export const colorOf = (field: ColorOf, id: string): AvatarColor => AVATAR_COLORS[field].find((c) => c.id === id) ?? AVATAR_COLORS[field][0]!;

/** What's saved, whatever its age: anything missing or no longer on its list is the default's. */
export function wholeAvatar(saved: { [K in keyof Avatar]?: unknown }, otherwise: Avatar = DEFAULT_AVATAR): Avatar {
  const look = Object.fromEntries(FIELDS.map((field) => [field, fits(field, saved[field]) ? saved[field] : otherwise[field]])) as Avatar;
  // A piece that's gone takes only its own color with it.
  if (isDyes(saved.dyes)) look.dyes = Object.fromEntries(Object.entries(saved.dyes).filter(isDye));
  // AVATAR-30: the color picked for what's worn, or its own. What's sent in the slot's own field is from pages before it was by piece.
  for (const slot of CLOTHES_SLOTS) look[`${slot}Color`] = look.dyes[look[slot] as ClothesId] ?? worn(slot, look[slot]).color ?? DEFAULT_AVATAR[`${slot}Color`];
  return look;
}

/** AVATAR-30: an outfit with only the colors that show, for everyone else. */
export const shownOnly = (avatar: Avatar): Avatar => ({ ...avatar, dyes: Object.fromEntries(clothesIn(avatar).flatMap((id) => (avatar.dyes[id] ? [[id, avatar.dyes[id]]] : []))) });

/** AVATAR-26: the items an outfit wears. */
export const clothesIn = (avatar: Avatar): ClothesId[] => CLOTHES_SLOTS.map((slot) => avatar[slot]).filter((id): id is ClothesId => id !== "none");

/** AVATAR-7: what may be saved: skin, hair and eyes, and the rest when it's sent (older pages don't know all of it). */
export function isAvatar(value: unknown): value is Partial<Avatar> {
  if (typeof value !== "object" || value === null) return false;
  const sent = value as { [K in keyof Avatar]?: unknown };
  return FIELDS.every((field) => (sent[field] === undefined ? !["skin", "hair", "eyes"].includes(field) : fits(field, sent[field])));
}
