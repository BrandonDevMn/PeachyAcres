# Combat

Rule prefix: `COMBAT` · Numbers: `balance.combat` (Run's chance: SKILL-4) · Code:
`backend/src/game/battle.ts`, `routes/battle.ts` (`maybeStartBattle`, turns) · Screen:
[ux/battle.md](../ux/battle.md)

Friendly, turn-based fights that sometimes interrupt fishing, mining and foraging. Cozy and
playful, never gory. Never on the farm, and never from sleeping or shops.

## Starting a battle

- **COMBAT-1** Every allowed gather that finds nothing also rolls a d20; at or below
  `balance.combat.battleUpTo` (changed by September and October's blessings, TIME-8) a battle
  starts. A gather that finds something never starts one. The energy and the gather's XP are spent
  once. The battle and the energy are saved together.
  *Why only on a miss:* a find is always safe, and skill levels make monsters rarer (the user's
  choice).
- **COMBAT-2** Who you meet, each with `balance.combat.enemyHealth` health, and their drop:

  | Where | Enemy | Drop |
  | ----- | ----- | ---- |
  | Tunnels | Rattlebones | Bone |
  | Ponds | Pond Serpent | Serpent Scale |
  | Woodlands | Sasquatch | Tuft of Fur |

- **COMBAT-3** One battle at a time. While one is on, gathers and sleeping answer 409 `in_battle`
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
- **COMBAT-6** Run costs `balance.combat.runEnergy` energy, or what's left if that's less, so it always
  works at 0. It escapes on a d100 at the Combat skill's chance (SKILL-4), with no drop. With a Sword
  in use it adds that Sword's bonus (SKILL-10) and wears it (SKILL-11). Without one, Run still works,
  with no bonus. Otherwise the enemy hits back and the battle goes on.
  *Why it never needs a Sword:* the battle screen has no way out, so a player without one would be
  stuck (the user, 2026-12-22).
- **COMBAT-7** Item eats one food from the Bag (COOK-4): it heals first, then the enemy hits back. It needs no
  Sword, wears none and earns no XP. Something that isn't food or that you have none of (409
  `no_usable_item`), or that would add nothing (COOK-5, 409 `not_hungry`), uses no turn.
- **COMBAT-8** Health is the character's own; a battle never takes it below 0.
- **COMBAT-11** A turn uses the Sword in use (SKILL-13); switching is free and uses no turn. Each tier has its own
  `balance.combat.attackBonus`; a Diamond one beats any enemy in one hit.

## Ending

- **COMBAT-9** Win (the enemy reaches 0): one of the enemy's drop, nothing else. Coming back later
  never gives the drop again. Marnie buys drops (TOWN).
- **COMBAT-10** Lose (your health reaches 0): health becomes `balance.combat.lostHealth` and energy
  `balance.combat.lostEnergy`, and you're sent home to the Sleep page; no Peachies or items are lost. Sleep refills both.

## Ideas / not now

- None yet.
