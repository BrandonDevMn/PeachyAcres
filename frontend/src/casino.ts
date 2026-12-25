import { balance } from "@shared/balance";

// Lola Stakes's words, docs/design/casino.md: the user's CHARACTER.md, verbatim.

export const LOLA = {
  name: "Lola Stakes",
  menuLine: "Runs the cozy casino",
  bio: "Lola Stakes runs Peachyville's pocket-sized casino, where the lamps are warm, the cards are clean, and nobody is allowed to glare at the dice. She remembers every neighbor's favorite snack but routinely forgets where she put the key to the till. Lola claims luck is just good manners with sparkles on it. Secretly, she turns every chair one inch clockwise before opening because she is convinced the building prefers it that way.",
  greetings: ["Come in! Luck wiped its feet.", "Warm seat, fresh deck?", "Feeling lucky—or just cozy?"],
  slots: {
    win: ["Three Peachies! The reels approve.", "Jingle, jangle—nicely done!", "A tiny jackpot for a big grin!"],
    lose: ["The reels are feeling bashful.", "Close! Even the cherries winced.", "No prize, but excellent spinning."],
  },
  blackjack: {
    win: ["Clean hand! Three Peachies for you.", "Twenty-one-ish perfection!", "You outfoxed the deck politely."],
    lose: ["Dealer wins. Tea still likes you.", "The cards had other plans.", "A brave hand, gently defeated."],
    bust: ["Over twenty-one—whoops-a-daisy!", "Bust! That hand got ambitious."],
  },
  broke: "You'll need 2 Peachies, sugar.",
  tired: `Rest up—games need ${balance.casino.playEnergy} energy.`,
} as const;

/** Rule 1: what a play costs (the server decides; this only greys the button out early). */
export const PLAY_GOLD = 2;
export const PLAY_ENERGY = balance.casino.playEnergy;

/** One of Lola's lines, picked at random. */
export const pick = <T,>(lines: readonly T[], random: () => number = Math.random): T => lines[Math.floor(random() * lines.length)]!;
