# Combat

Rule prefix: `COMBAT` · Numbers: `balance.combat` · Code:
`backend/src/game/battle.ts`, `routes/battle.ts` (turns) · Screen:
[ux/battle.md](../ux/battle.md)

Friendly, turn-based fights. Cozy and playful, never gory. Delving
([delving.md](delving.md)) and the mine's bosses ([mine-bosses.md](mine-bosses.md)) start them.

## Starting a battle

- **COMBAT-1** Delving (DELVE-3) and the mine's bosses (BOSS-4) start a battle, each with its own button. A gather never does.
- **COMBAT-2** Delving's enemies and their drop. Their health is the level's (DELVE-4). The mine's bosses are BOSS-1:

  | Enemy | Drop |
  | ----- | ---- |
  | Rattlebones | Bone |
  | Pond Serpent | Serpent Scale |
  | Sasquatch | Tuft of Fur |

- **COMBAT-3** One battle at a time. While one is on, gathers, another delve and sleeping answer 409 `in_battle`
  and change nothing; everything else still works. Restarting the game opens it on the battle, never with a new roll. One
  begun on another device shows "You're in a battle with {enemy}!" on every page, with a button to it. Two battles can't
  start at once.
- **COMBAT-15** As it starts, you and the monster each roll a d`initiativeDie`: you add your Combat level, it adds its
  initiative (COMBAT-17). The higher goes first, you on a tie. When the monster does, it attacks at once, in the same write as the start,
  and can win the fight with it (COMBAT-10). After that a turn is always yours, then the monster's.
  *Why no warning at low health:* the user's choice (2026-12-23).

## Attacks

Both sides work the same way, with a weapon or a move, so a player could one day fight another.

- **COMBAT-13** To hit: `balance.combat.baseHit` + the attacker's skill + the weapon's or move's attack bonus − the target's defense, in
  percent, from `lowestHit` to `highestHit`. That number or lower on a d100 hits. A player's skill and defense are both their
  Combat level; a monster's are its offense and defense.
- **COMBAT-14** A hit does the weapon's or move's damage die + its damage bonus − the target's armor, and never less than
  `balance.combat.leastDamage`. A miss does nothing.
- **COMBAT-11** A Sword of any tier rolls a d`swordDie`. Each tier has its own `balance.combat.attackBonus` and `damageBonus`,
  which change apart.
  *Why the attack bonus grows like a tool's (SKILL-10):* a tier wins back what ten stages of defense take (the user, 2026-12-23).
  A turn uses the Sword in use (SKILL-13); switching is free and
  uses no turn.
- **COMBAT-16** Armor takes `balance.combat.armor` off each hit, by its tier. It's worn and picked like a tool (SKILL-10, SKILL-13), and
  wears 1 use for each hit taken, none for a miss. Marnie sells it in Iron (TOWN-7), and every tier is made at the workbench (CRAFT-3).
- **COMBAT-17** A monster's offense, defense, initiative and extra damage each go up by 1 every so many stages, and its armor is
  a plain number (`balance.combat.monsters`), all by monster. The three are the same for now.
- **COMBAT-18** Every monster has two moves for now, a weak one that's always ready and a strong one with a recharge die
  (`balance.combat.moves`): Rattlebones has Bone Bonk and Rib Rattler, the Pond Serpent Tail Slap and Tidal Chomp, Sasquatch
  Big Swat and Mega Hug. On its turn it rolls the recharge die, and on a 1 it uses the strong one at once, else the weak one.
  Its stage's extra damage is added to any move.

## Turns

- **COMBAT-4** A turn sends the battle's id, the turn number it was shown, a request id and the
  action. The server rolls, applies and saves the whole turn in one write (conditioned on the
  battle's turn and status): the same request twice gets the first answer again; an old turn
  number gets 409 `stale_turn` with the battle as it is; of two turns at once, one wins.
- **COMBAT-5** Attack needs a Sword, any tier (else 409 `no_sword`, "You need a sword. Marnie Trinkett
  gives your first one free.", no turn used; with none in use, SKILL-13). You attack, then the enemy attacks
  back if it still has health (COMBAT-13).
- **COMBAT-6** Run always works: the battle ends with no drop and no hit back. It costs no energy, earns no XP, wears no
  Sword and needs none. Leaving the battle's page for any other is running away too; opening The Crossroads alone isn't, nor is closing the
  game or locking the phone: the battle waits. The next battle is a new one, at full health.
  *Why no XP:* starting and running over and over would be nearly free levels.
- **COMBAT-7** Item eats one food from the Bag (COOK-4), or casts a scroll (COMBAT-19). Food: it heals first, then the enemy hits back. It needs no
  Sword, wears none and earns no XP. Something that's neither, or that you have none of (409
  `no_usable_item`), or that would add nothing (COOK-5, 409 `not_hungry`), uses no turn.
- **COMBAT-8** Health is the character's own; a battle never takes it below 0.
- **COMBAT-12** An Attack takes energy, by the Sword's tier (SKILL-16). With less than that it's 409
  `too_tired_to_attack`, "Too tired to attack. You need {energy} energy.", and no turn is used. Item and Run still work.
- **COMBAT-19** A spell scroll (MAGIC-2) is cast with Item and takes the turn. A Firebolt hits and hurts exactly as a Trusty Sword does (COMBAT-13,
  COMBAT-14, `shared/magic.ts`), and its damage is fire. It takes that Sword's energy (COMBAT-12) and earns an Attack's XP, but needs no Sword and
  wears none. The scroll is used up, hit or miss.
- **COMBAT-20** A monster weak to an element, a spell's or a Sword's (MAGIC-10), takes `weakTimes` as much of that damage
  (`balance.combat.weakTo`). None is, for now.
- **COMBAT-21** A monster's attacks can have an element (`balance.combat.attacksWith`), which armor with that element blocks more of
  (MAGIC-10). None has one, for now.

## Ending

- **COMBAT-9** Win (the enemy reaches 0): one of the enemy's drop, nothing else. Coming back later
  never gives the drop again. Marnie buys drops (TOWN).
- **COMBAT-10** Lose (your health reaches 0): health becomes `balance.combat.lostHealth` and energy
  `balance.combat.lostEnergy`, and you're sent home to the Sleep page; no Peachies or items are lost. Sleep refills both.

## Ideas / not now

- Players fighting each other (the user asked, 2026-12-23): the sums already work for it. To settle: live or against a copy, matching by level, what's
  at stake. Claude's suggestion: friendly duels against a copy of a guildmate, with nothing to lose.
- Monsters with different stats and moves, and armor.
