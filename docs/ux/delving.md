# The Delving page

Rule prefix: `DELVEUI` · Code: `frontend/src/components/DelvingScreen.tsx` · Game rules:
[design/delving.md](../design/delving.md) · The fight: [battle.md](battle.md)

- **DELVEUI-1** Delving is a tile in the launcher's Activities, after Foraging (SHELL-14). Its page is named after the
  dungeon, with the dungeon's own scene at the top, as tall as an action screen's (ACT-1), and nobody in it.
- **DELVEUI-2** Under the name: "Level 05" between a back and a forward button, "Your deepest" or "Cleared", one level a tap
  (DELVE-5). It opens on the deepest, and remembers the one picked until the game is closed. Then the Combat level and its XP.
- **DELVEUI-3** "Delve" starts a fight and opens the battle. Under the word: "Each attack takes 10 energy", with the Sword in use.
- **DELVEUI-4** With less energy than one Attack takes, Delve opens "Out of energy" (DS-20) instead: the fight would be free,
  but nothing could be done in it. Without a Sword it's off and leads to Marnie; with none in use, to "Your tools" (DS-14).
- **DELVEUI-5** Below: "One of these waits here", or "A stronger monster waits here" on every fifth level, with "Lvl 5 · 20 health" and the
  enemies' pictures and names. Then the Sword in use (ACT-10).

## Ideas / not now

- None yet.
