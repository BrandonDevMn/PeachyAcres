import type { PersonIcon } from "./icons";

// The town's buyers as the app shows them: Gill McReel (spec 023) and Rocky McPebble (spec 026).
// Their prices come from the server; these are their words.

export interface Merchant {
  id: "gill" | "rocky";
  name: string;
  portrait: PersonIcon;
  greetings: readonly string[];
  catchphrase: string;
  /** Shown when the player carries nothing they buy. */
  empty: string;
  /** The list's accessible name. */
  listLabel: string;
  /** What they say after handing over a starter tool (spec 027). */
  thanks: string;
}

export const GILL_MCREEL: Merchant = {
  id: "gill",
  name: "Gill McReel",
  portrait: "gill",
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
