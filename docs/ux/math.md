# The Math button

Rule prefix: `MATH` · Code: `frontend/src/math.ts` (the sums), `MathButton.tsx`, `App.tsx` (which page has which) · Game rules:
[design/skills.md](../design/skills.md), [design/gathering.md](../design/gathering.md), [design/combat.md](../design/combat.md)

- **MATH-1** Pages where something is rolled have a Math button to the left of the Library button (LIBUI-7), beside the small title too: Fishing, Mining,
  Foraging, Plots and a plot, Barns, Coops, Kennels, Delving and a fight. It isn't there until the player's levels are known. With both buttons and no
  Back, the page's name uses the room on the left as well, so a long one still fits.
- **MATH-2** It opens a pop-up, "Your numbers now": a card for each sum, with a line for each thing that changes it and the total under them. It's what
  the player would roll with now, never their last roll (the user's choice).
- **MATH-3** A chance starts with what everyone has, then the level, the tool, its rune, the month's blessing and the stage (SKILL-4), each only when it
  changes something. It says so when the most or the least cuts it off, and when no tool is in use.
  *Why:* every total comes from the function the server rolls with (`backend/src/shared/`), never from adding up the lines, so the two can't differ.
- **MATH-4** Mining and Foraging add each open find's own odds (GATHER-5) and Fishing the rarities' (FISH-3), before and after Fortune. Every page ends with what
  one use costs in energy, wears and earns in XP, and what a rune does to each.
- **MATH-5** Delving shows a fight at the chosen level, a boss's stage of the mine that boss's fight, and a fight its own. It has both sides
  (the user's choice): the chance to hit, the damage, each move after armor, and who goes first. Before a delve the three monsters are one, "the monster", since they're
  the same for now (COMBAT-17).

## Ideas / not now

- The last roll, die by die: the user chose the numbers now instead (2026-12-25).
