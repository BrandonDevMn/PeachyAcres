# The Smelters page

Rule prefix: `SMELTUI` · Code: `frontend/src/components/SmeltersScreen.tsx`, `MachinesScreen.tsx` (shared with creameries), `Equation.tsx` · Game rules:
[design/smelters.md](../design/smelters.md)

- **SMELTUI-1** Smelters is a tile in the launcher's Your farm section (SHELL-14), with its own banner. With
  none built, its page says "No smelters yet." and leads to Walter.
- **SMELTUI-2** Every smelter is a card, in order: its picture (cold, with a fire, or with an ingot ready), its
  number, what it's doing in words ("Empty", "Smelting Iron Ore. Ready tomorrow.", "Iron Ingot ready", "Coal ready"), and
  the one thing to do: Load, Take, or nothing while it smelts. "Add Smelter" after them opens Walter's shop.
- **SMELTUI-3** Above them, "Take all" ("2 of 3 · 20 energy") and "Load all" ("3 empty"), off with the reason
  when not even one can be done ("Nothing ready", "None empty", "Nothing to load"). "Too tired" leaves them on (DS-20).
  Taking says what came out in a toast for each kind ("+2 Iron Ingot").
- **SMELTUI-4** Load and Load all ask "What do you want to load?" in a pop-up: each recipe by what it makes, with its
  equation (CRAFTUI-2) and, for all, how many it would load ("Loads 2 of 3 · 20 energy"). One there isn't enough for is
  off and says why. A tap on a recipe loads it.
  *Why it asks:* so nothing is used without the player choosing it (the user's choice).

## Ideas / not now

- None yet.
