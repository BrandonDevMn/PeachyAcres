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
export const AVATAR_COLORS = { skin: SKIN, hair: HAIR, eyes: EYES, beardColor: HAIR, scarfColor: CLOTH, topColor: CLOTH, bottomsColor: CLOTH, shoesColor: CLOTH } as const;
export type ColorOf = keyof typeof AVATAR_COLORS;

/** Something to wear. Its pictures are `<slot>/<id>` (scripts/make-avatar.py, scripts/make-headwear.py). */
export interface Wearable {
  id: string;
  name: string;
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

/** AVATAR-21: everything there is to wear, free for everyone. An id is saved with a player, so never remove or rename one. */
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
    { id: "straw-hat", name: "Straw hat", kind: "hat" },
    { id: "rain-hat", name: "Rain hat", kind: "hat" },
    { id: "flower-hat", name: "Flower hat", kind: "hat" },
    { id: "sun-hat", name: "Sun hat", kind: "hat" },
    { id: "wizard-hat", name: "Wizard hat", kind: "hat" },
    { id: "aviator-cap", name: "Aviator cap", kind: "hat" },
    { id: "captains-cap", name: "Captain's cap", kind: "hat" },
    { id: "goggles", name: "Goggles", kind: "over" },
    { id: "jack-o-lantern", name: "Jack-o'-lantern", kind: "mask" },
  ],
  glasses: [
    { id: "none", name: "None" },
    { id: "round-glasses", name: "Round" },
  ],
  scarf: [
    { id: "none", name: "None" },
    { id: "scarf", name: "Scarf" },
  ],
  top: [
    { id: "plaid-shirt", name: "Plaid shirt" },
    { id: "plain-shirt", name: "Plain shirt" },
    { id: "raincoat", name: "Raincoat" },
    { id: "tweed-waistcoat", name: "Tweed waistcoat" },
    { id: "garden-apron", name: "Garden apron" },
    { id: "work-vest", name: "Work vest" },
    { id: "explorers-vest", name: "Explorer's vest" },
    { id: "wizards-coat", name: "Wizard's coat" },
    { id: "farm-vest", name: "Farm vest" },
    { id: "dealers-waistcoat", name: "Dealer's waistcoat" },
    { id: "embroidered-vest", name: "Embroidered vest" },
    { id: "cardigan", name: "Cardigan" },
    { id: "captains-waistcoat", name: "Captain's waistcoat" },
  ],
  bottoms: [
    { id: "overalls", name: "Overalls", bib: true },
    { id: "jeans", name: "Jeans" },
    { id: "trousers", name: "Trousers" },
    { id: "tweed-trousers", name: "Tweed trousers" },
    { id: "patched-trousers", name: "Patched trousers" },
    { id: "cargo-trousers", name: "Cargo trousers" },
    { id: "wizards-trousers", name: "Wizard's trousers" },
    { id: "riding-trousers", name: "Riding trousers" },
    { id: "slim-trousers", name: "Slim trousers", long: true },
    { id: "smart-trousers", name: "Smart trousers", long: true },
    { id: "garden-skirt", name: "Garden skirt", skirt: true },
    { id: "pleated-skirt", name: "Pleated skirt", skirt: true },
    { id: "long-skirt", name: "Long skirt", long: true, skirt: true },
  ],
  shoes: [
    { id: "boots", name: "Boots" },
    { id: "sneakers", name: "Sneakers" },
    { id: "rubber-boots", name: "Rubber boots", tall: true },
    { id: "lace-ups", name: "Lace-ups" },
    { id: "clogs", name: "Clogs" },
    { id: "work-boots", name: "Work boots" },
    { id: "buckled-boots", name: "Buckled boots" },
    { id: "curly-shoes", name: "Curly shoes" },
    { id: "riding-boots", name: "Riding boots", tall: true },
    { id: "heels", name: "Heels" },
    { id: "buckled-shoes", name: "Buckled shoes" },
    { id: "ankle-boots", name: "Ankle boots" },
    { id: "polished-shoes", name: "Polished shoes" },
  ],
} as const satisfies Record<string, readonly Wearable[]>;
export type Slot = keyof typeof WARDROBE;

/** The whole outfit, saved as one thing (AVATAR-7): an id for every color and every slot. A new one is a new field with a default. */
export type Avatar = Record<ColorOf, string> &
  Record<Slot, string> & {
    /** AVATAR-20: show the armor in use over the clothes. */
    showArmor: boolean;
  };

/** AVATAR-6: a farmer who has never saved one. */
export const DEFAULT_AVATAR: Avatar = {
  skin: "tan",
  hair: "brown",
  eyes: "brown",
  haircut: "tousled",
  beard: "none",
  beardColor: "brown",
  headwear: "none",
  glasses: "none",
  scarf: "none",
  scarfColor: "purple",
  top: "plaid-shirt",
  topColor: "peach",
  bottoms: "overalls",
  bottomsColor: "denim",
  shoes: "boots",
  shoesColor: "saddle",
  showArmor: true,
};

const listOf = (field: string): readonly { id: string }[] | null =>
  field in AVATAR_COLORS ? AVATAR_COLORS[field as ColorOf] : field in WARDROBE ? WARDROBE[field as Slot] : null;
const fits = (field: string, value: unknown): boolean => (field === "showArmor" ? typeof value === "boolean" : !!listOf(field)?.some((x) => x.id === value));
const FIELDS = Object.keys(DEFAULT_AVATAR) as (keyof Avatar)[];

/** What's worn in a slot. */
export const worn = (slot: Slot, id: string): Wearable => (WARDROBE[slot] as readonly Wearable[]).find((w) => w.id === id) ?? WARDROBE[slot][0];
export const colorOf = (field: ColorOf, id: string): AvatarColor => AVATAR_COLORS[field].find((c) => c.id === id) ?? AVATAR_COLORS[field][0]!;

/** What's saved, whatever its age: anything missing or no longer on its list is the default's. */
export function wholeAvatar(saved: { [K in keyof Avatar]?: unknown }, otherwise: Avatar = DEFAULT_AVATAR): Avatar {
  return Object.fromEntries(FIELDS.map((field) => [field, fits(field, saved[field]) ? saved[field] : otherwise[field]])) as Avatar;
}

/** AVATAR-7: what may be saved: skin, hair and eyes, and the rest when it's sent (older pages don't know all of it). */
export function isAvatar(value: unknown): value is Partial<Avatar> {
  if (typeof value !== "object" || value === null) return false;
  const sent = value as { [K in keyof Avatar]?: unknown };
  return FIELDS.every((field) => (sent[field] === undefined ? !["skin", "hair", "eyes"].includes(field) : fits(field, sent[field])));
}
