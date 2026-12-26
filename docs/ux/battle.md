# Battle screen

Rule prefix: `BATTLEUI` · Code: `frontend/src/components/BattleScreen.tsx` · Game rules:
[design/combat.md](../design/combat.md) · Art: `enemy-<id>-1` to `-4` (idle, attack, hit,
defeated)

A mix of an action screen and a shop: the place's banner and name, you and the enemy face to face, what has happened, then
the buttons, playable one-handed.

## Rules

- **BATTLEUI-1** At the top, the place's banner (SHELL-16) and its name: "Mosslantern Depths". Then one card with your portrait (in beta, your avatar: AVATAR-22) on
  the left, mirrored to face the enemy, and the enemy on the right (its idle frame), each with its name and a health bar with
  numbers under it. The page has no Back. The launcher button is there: going
  anywhere is running away (COMBAT-6), and a toast says "You got away!". The banner is Delving's (DELVEUI-1). A mine boss is fought
  in "Pebblepick Tunnel", with the mine's banner. A long name wraps.
- **BATTLEUI-2** Under the card, a box of one height with the whole fight in it, the newest line on top and the last turn in bold;
  it scrolls by itself. It starts with "Sasquatch blocks your way!", and starts again when the game is reopened. Then who goes
  first ("You rolled 14, Rattlebones rolled 9. You go first!") and the monster's attack if it did (COMBAT-15). The lines: "You swung your Iron
  Sword at Sasquatch! It hit, dealing 4 damage." or "It missed.", "Rattlebones used Bone Bonk! It hit, dealing 2 damage.", "You got away!",
  "You won! You found a Bone.", "You're worn out... You head home to rest." VoiceOver hears each turn once, in the order it happened.
  Then Attack, with its energy and its chance to hit (COMBAT-13) under the word, Auto, Item and Run, each at least 44 points.
- **BATTLEUI-7** Auto looks like an action screen's (ACT-15). Tapped, it turns green and attacks with the Sword in use again and
  again, the first time at once, then every `BATTLE_AUTO_GAP_MS`; the other three buttons wait. It stops when it's tapped again (the
  attack under way finishes), when the fight ends, when there's too little energy, when the Sword breaks, on any refusal and when
  the connection fails. It's never on when a battle opens.
  *Why it doesn't stop for low health:* the user's choice (2026-12-23), knowing it can lose the fight.
- **BATTLEUI-6** Item opens a sheet of the food and spell scrolls you carry (INV-9), each with what it gives and Eat (Drink for
  Coffee and Milk), off and saying why when it would add nothing (COOK-5), and "Eating uses your
  turn."; with none, "You have no food. Cook some in your kitchen." Cancel costs no turn. The box says "You
  ate Scrambled Eggs: +3 health, +100 energy!", then the enemy's hit.
- **BATTLEUI-3** Without a Sword, or with none in use ("Pick a sword to use."), Attack and Auto are greyed out with
  that line under the buttons (DS-14); Item and Run still work. With too little energy (COMBAT-12) it's the same: "Too tired to attack.
  You need 60 energy. Eat something, or run."
  *Why not DS-20's pop-up:* its food would skip the enemy's turn, and there's no sleeping in a battle. If the Bag can't be read, Attack stays on and the server's
  answer explains.
- **BATTLEUI-4** Animations (a short lunge, a flash on a hit, the enemy's frames) play only after
  the server answers; Reduce Motion skips them.
- **BATTLEUI-5** The end card says "You won!", "You got away!" or "Home to rest", with the drop,
  "Stage 06 is open!" when the win opened one (DELVE-2, BOSS-3), and Continue: back to the dungeon, or the mine, after a win or an escape, to the Sleep page after losing.

## Ideas / not now

- None yet.
