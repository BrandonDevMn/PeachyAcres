# Combat

Rule prefix: `COMBAT` · Numbers: `balance.combat` · Code:
`backend/src/game/battle.ts`, `routes/battle.ts` (turns) · Screen:
[ux/battle.md](../ux/battle.md)

Friendly, turn-based fights. Cozy and playful, never gory. Delving starts them
([delving.md](delving.md)).

## Starting a battle

- **COMBAT-1** Only delving starts a battle (DELVE-3). Gathering never does.
- **COMBAT-2** The enemies and their drop. Their health is the level's (DELVE-4):

  | Enemy | Drop |
  | ----- | ---- |
  | Rattlebones | Bone |
  | Pond Serpent | Serpent Scale |
  | Sasquatch | Tuft of Fur |

- **COMBAT-3** One battle at a time. While one is on, gathers, another delve and sleeping answer 409 `in_battle`
  and change nothing; everything else still works. Every page shows "You're in a battle with
  {enemy}!" with a button back to it. Reloading, restarting or a second device shows the same
  battle, never a new roll. Two battles can't start at once.

## Turns

- **COMBAT-4** A turn sends the battle's id, the turn number it was shown, a request id and the
  action. The server rolls, applies and saves the whole turn in one write (conditioned on the
  battle's turn and status): the same request twice gets the first answer again; an old turn
  number gets 409 `stale_turn` with the battle as it is; of two turns at once, one wins.
- **COMBAT-5** Attack needs a Sword, any tier (else 409 `no_sword`, "You need a sword. Marnie Trinkett
  gives your first one free.", no turn used; with none in use, SKILL-13). It deals a d`attackDie` + the
  Sword's `attackBonus` (COMBAT-11). If the enemy
  still has health, it hits back for a d`enemyHitDie`.
- **COMBAT-6** Run always works: the battle ends with no drop and no hit back. It costs no energy, earns no XP, wears no
  Sword and needs none. The next battle is a new one, at full health.
  *Why no XP:* starting a fight is free too, so starting and running over and over would be free levels.
- **COMBAT-7** Item eats one food from the Bag (COOK-4): it heals first, then the enemy hits back. It needs no
  Sword, wears none and earns no XP. Something that isn't food or that you have none of (409
  `no_usable_item`), or that would add nothing (COOK-5, 409 `not_hungry`), uses no turn.
- **COMBAT-8** Health is the character's own; a battle never takes it below 0.
- **COMBAT-11** A turn uses the Sword in use (SKILL-13); switching is free and uses no turn. Each tier has its own
  `balance.combat.attackBonus`; an Attack's damage doesn't depend on the Combat skill.
- **COMBAT-12** An Attack takes energy, by the Sword's tier (`balance.combat.attackEnergy`). With less than that it's 409
  `too_tired_to_attack`, "Too tired to attack. You need {energy} energy.", and no turn is used. Item and Run still work.

## Ending

- **COMBAT-9** Win (the enemy reaches 0): one of the enemy's drop, nothing else. Coming back later
  never gives the drop again. Marnie buys drops (TOWN).
- **COMBAT-10** Lose (your health reaches 0): health becomes `balance.combat.lostHealth` and energy
  `balance.combat.lostEnergy`, and you're sent home to the Sleep page; no Peachies or items are lost. Sleep refills both.

## Ideas / not now

- None yet.
