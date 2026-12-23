# Battle screen

Rule prefix: `BATTLEUI` · Code: `frontend/src/components/BattleScreen.tsx` · Game rules:
[design/combat.md](../design/combat.md) · Art: `enemy-<id>-1` to `-4` (idle, attack, hit,
defeated)

The handoff's diagonal layout: the enemy upper right, you lower left, three big buttons under the
scene, playable one-handed.

## Rules

- **BATTLEUI-1** The place's scene is the background. The enemy (its idle frame) is upper right;
  your portrait in a frame lower left. The enemy's name and health are upper left, yours lower
  right, as bars with numbers. The enemy's level is next to its name: "Rattlebones Lvl 5" (DELVE-4). The top bar has no Back; the footer shows only the stats, with no launcher button
  (SHELL-4).
- **BATTLEUI-2** Under the scene: the battle message, read once by VoiceOver, in the order the turn
  happened ("You hit Rattlebones for 4!", "Rattlebones hits you for 2!", "You got away!", "You won! You found a Bone.", "You're worn out... You head home to rest."),
  then Attack, with its energy under the word, Item and Run, each at least 44 points.
- **BATTLEUI-6** Item opens a sheet of the food you carry, each with what it gives and Eat (Drink for
  Coffee and Milk), off and saying why when it would add nothing (COOK-5), and "Eating uses your
  turn."; with none, "You have no food. Cook some in your kitchen." Cancel costs no turn. The message is "You
  ate Scrambled Eggs: +3 health, +5 energy!", then the enemy's hit.
- **BATTLEUI-3** Without a Sword, or with none in use ("Pick a sword to use."), Attack is greyed out with
  that line under the buttons (DS-14); Item and Run still work. With too little energy (COMBAT-12) it's the same: "Too tired to attack.
  You need 10 energy. Eat something, or run."
  *Why not DS-20's pop-up:* its food would skip the enemy's turn, and there's no sleeping in a battle. If the Bag can't be read, Attack stays on and the server's
  answer explains.
- **BATTLEUI-4** Animations (a short lunge, a flash on a hit, the enemy's frames) play only after
  the server answers; Reduce Motion skips them.
- **BATTLEUI-5** The end card says "You won!", "You got away!" or "Home to rest", with the drop,
  "Level 06 is open!" when the win opened one (DELVE-2), and Continue: back to the dungeon after a win or an escape, to the Sleep page after losing.

## Ideas / not now

- None yet.
