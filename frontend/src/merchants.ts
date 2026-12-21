import type { PersonIcon } from "./icons";

// The town's buyers as the app shows them: Gill McReel (docs/design/town.md) and Rocky McPebble (docs/design/town.md).
// Their prices come from the server; these are their words.

export interface Merchant {
  id: "gill" | "rocky" | "petunia" | "timber" | "marnie" | "daisy";
  name: string;
  portrait: PersonIcon;
  /** What they do, under their name (docs/ux/town-screens.md; the same words as Peachyville's rows). */
  tagline: string;
  greetings: readonly string[];
  catchphrase: string;
  /** Shown when the player carries nothing they buy. */
  empty: string;
  /** The list's accessible name. */
  listLabel: string;
  /** What they say after handing over a starter tool (docs/design/town.md). */
  thanks: string;
  /** What they say instead of a greeting in Winturr, if anything (docs/design/town.md). */
  winturr?: string;
}

export const GILL_MCREEL: Merchant = {
  id: "gill",
  name: "Gill McReel",
  portrait: "gill",
  tagline: "Buys anything with fins",
  greetings: [
    "Ahoy! Did I ever tell you about the fish bigger than the town hall?",
    "Fins? I'll buy 'em. Don't ask what for.",
    "Smell that? That's the smell of business!",
    "That fish story? It got bigger since yesterday. So did the fish.",
  ],
  catchphrase: "You hook 'em, I book 'em!",
  empty: "Come back when you've hooked something!",
  listLabel: "Your fish",
  thanks: "There you go! Now go hook 'em.",
};

export const ROCKY_MCPEBBLE: Merchant = {
  id: "rocky",
  name: "Rocky McPebble",
  portrait: "rocky",
  tagline: "Buys stone and jewels",
  greetings: [
    "Careful where you step! That pebble has feelings.",
    "Have you met Gerald? He's a pebble. He's a little shy.",
    "Ooh! Is that something shiny in your pocket?",
    "Every rock has a story. Most of them are about being a rock.",
  ],
  catchphrase: "Never take a good rock for granite!",
  empty: "No rocks? Gerald is disappointed. Come back with something shiny!",
  listLabel: "Your rocks",
  thanks: "A fine pick! Be gentle with the rocks.",
};

export const PETUNIA_MCSPROUT: Merchant = {
  id: "petunia",
  name: "Petunia McSprout",
  portrait: "petunia",
  tagline: "Sells seeds, buys crops",
  greetings: [
    "Have you met Gordon? He's my prize pumpkin. Say hello, Gordon!",
    "Psst! The carrots say the radishes are seeing each other.",
    "Don't mind the dirt, dear. It's lucky dirt.",
    "A little gossip and a lot of water. That's my secret!",
  ],
  catchphrase: "Lettuce do business!",
  empty: "No crops yet? Plant a few seeds and tell them something juicy!",
  listLabel: "Your crops",
  thanks: "Lettuce do business!",
  winturr: "Winter. Ugh. Don't get me started. Come back in Spring!",
};

// Timber McStump, docs/design/town.md. Greetings and lines: drafts the user kept.
export const TIMBER_MCSTUMP: Merchant = {
  id: "timber",
  name: "Timber McStump",
  portrait: "timber",
  tagline: "Buys wood and woodland finds",
  greetings: [
    "This bark tastes like oak. Trust me, I'd know.",
    "Did you hear that rustle? Was that a squirrel? Don't tell me if it was.",
    "Nothing beats the smell of fresh-cut wood. Except maybe syrup.",
    "Bring me anything from the woods. Except squirrels.",
  ],
  catchphrase: "Wood you like to make a deal?",
  empty: "Nothing from the woods yet? Grab an axe and get chopping!",
  listLabel: "Your wood and finds",
  thanks: "There you go! Swing from the hips.",
};

// Marnie McKeepsake, docs/design/town.md. Her words are the user's CONTENT.json.
export const MARNIE_MCKEEPSAKE: Merchant = {
  id: "marnie",
  name: "Marnie McKeepsake",
  portrait: "marnie",
  tagline: "Buys battle keepsakes",
  greetings: [
    "Welcome to my little keepsake corner!",
    "Ooh! Back from an adventure, are we?",
    "Any tales to go with those scales?",
    "Let’s see what curious treasures you’ve brought me today!",
  ],
  catchphrase: "I’ve got a bone to pick — and I’ll pay for it!",
  empty: "No keepsakes today? No bones about it — there’s always another adventure!",
  listLabel: "Your keepsakes",
  // docs/design/town.md: after taking the free Sword (the user approved this line).
  thanks: "Every adventurer needs one! Bring me back a story.",
};

// Daisy McMoo, docs/design/animals.md. Every line is the user's (2026-12-19). Her cows are
// sold on her page by CowShop, below this shop.
export const DAISY_MCMOO: Merchant = {
  id: "daisy",
  name: "Daisy McMoo",
  portrait: "daisy",
  tagline: "Sells cows, buys milk",
  greetings: [
    "Well, hello there! Fancy a little moo in your life?",
    "Welcome! The cows have been asking about you. Probably.",
    "Come on in! Everything here is udderly delightful.",
  ],
  // Said after a sale.
  catchphrase: "That's moo-velous milk! Your cows must be living the good life.",
  empty: "Let's get a moo-ve on!",
  listLabel: "Your milk",
  thanks: "Every farmer needs a trusty milk pail. This one's on me!",
};

/** Daisy's words for cows (docs/design/animals.md). */
export const DAISY_COWS = {
  bought: "Congratulations on your new moo-mate! Give her plenty of snacks and tell her I said hello.",
  full: "You're fresh out of moo-room! Pay Walter a visit and get another barn built.",
} as const;

/** ANIMAL-12: Daisy after a chicken is bought (Claude's line, at the user's request, 2026-12-21). */
export const DAISY_CHICKENS = {
  bought: "Cluck-tastic choice! She's already fluffing up her nest. Give her a scratch behind the wattle for me!",
} as const;
