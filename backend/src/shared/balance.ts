// Every game number: prices, odds, XP, costs, starting values. The design docs in docs/design/
// refer to these by name (`balance.player.startEnergy`) and never repeat the values, so the two
// can't drift. Change a number here, and only after the user agrees (CLAUDE.md).
//
// Each number is the user's unless its comment says "Claude's pick", which means the user left it
// to Claude ("you pick for now") and it can be revisited.
//
// Shared by the server (which decides everything) and the page (which may show a number, never
// decide with it). Plain data only: no functions, no imports.

export const balance = {
  /** docs/design/player.md */
  player: {
    /** A new character's energy, and its maximum. */
    startEnergy: 100,
    /** A new character's health, and its maximum. */
    startHealth: 10,
    /** Character level = ⌊sum of skill levels ÷ this⌋ + 1. */
    skillLevelsPerCharacterLevel: 10,
    /** Max energy added by each character level above 1. */
    energyPerLevel: 10,
    /** Max health added by each character level above 1. */
    healthPerLevel: 1,
  },
} as const;
