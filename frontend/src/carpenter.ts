import type { Merchant } from "./merchants";

// Walter Wall, docs/design/animals.md and town.md. Every line of WALTER_SAYS is the user's (2026-12-19);
// change the spec before changing the wording.

export const WALTER_SAYS = {
  name: "Walter Wall",
  menuLine: "Builds barns for your farm",
  greetings: ["Well, knock on wood! Look who's here!", "Fancy a barn? I've got just the boards for it.", "Measure twice, build once, tea whenever!"],
  built: "Nailed it! Your new barn is ready. I've already wished it good luck!",
  short: "We're a few planks short of a barn, I'm afraid. Come back when you've gathered a bit more!",
} as const;

/**
 * Walter as a shop: he took over the lumber yard (TOWN-2). These lines are plain facts, waiting for the
 * user's own words (docs/handoff.md).
 */
export const WALTER_WALL: Merchant = {
  id: "walter",
  name: WALTER_SAYS.name,
  portrait: "walter",
  tagline: "Builds barns, buys wood",
  greetings: WALTER_SAYS.greetings,
  catchphrase: "Sold. Here's your Peachies.",
  empty: "You have no wood or woodland finds to sell.",
  listLabel: "Your wood and finds",
  thanks: "Here's your axe.",
};
/** After he builds a workbench: a plain fact too, until the user's words come. */
export const WORKBENCH_BUILT = "Your workbench is ready. You'll find it at your farm.";
/** After a kitchen and a smelter: the user asked Claude to pick these (2026-12-22). The creamery's, the aquarium's and the bonfire's are the same plain fact. */
export const KITCHEN_BUILT = "Your kitchen is ready. You'll find it at your farm.";
export const SMELTER_BUILT = "Your smelter is ready. You'll find it at your farm.";
export const AQUARIUM_BUILT = "Your aquarium is ready. You'll find it at your farm.";
export const BONFIRE_BUILT = "Your bonfire is ready. You'll find it at your farm.";
export const CREAMERY_BUILT = "Your creamery is ready. You'll find it at your farm.";
