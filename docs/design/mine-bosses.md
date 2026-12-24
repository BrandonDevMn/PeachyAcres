# The mine's bosses

Rule prefix: `BOSS` · Numbers: `balance.bosses`, `balance.combat.moves`, `balance.shops.buys.marnie` · Code:
`backend/src/shared/bosses.ts` (who they are), `routes/mining.ts` (starting a fight), `routes/fights.ts` (shared with
[delving](delving.md)), `routes/battle.ts` (what a win opens), `game/stages.ts` · The fights: [combat.md](combat.md) · Screen:
ACT-16 in [ux/action-screens.md](../ux/action-screens.md)

Pebblepick Tunnel has a boss on every tenth stage from 10 to 80, just before a new ore or gem opens. It has to be beaten to go
further.

## Rules

- **BOSS-1** The eight, each with its stage (`balance.bosses`) and its own item. The names and items are the user's.

  | Stage | Boss | What it is | Drops | Guards |
  | ----- | ---- | ---------- | ----- | ------ |
  | 10 | Hissy Fitz | Medusa | Shed Snakeskin | Copper Ore |
  | 20 | Rusty Hinges | Iron golem | Iron Heart | Iron Ore |
  | 30 | Scorchibald | Red dragon | Ember Scale | Gold Ore |
  | 40 | Seymour Lots | Cyclops | Diamond Monocle | Uncut Diamond |
  | 50 | Sir Mortimer Gloom | Death knight | Cracked Helm | Darksteel Ore |
  | 60 | Count Snackula | Vampire | Velvet Cape | Mythreal Ore |
  | 70 | Tara Rasque | The Tarasque of French legend | Spiked Shell | Adamantine Ore |
  | 80 | Lichard | Lich | Cursed Crown | Necronium Ore |

- **BOSS-2** A boss's stage is only the fight. Nothing can be mined there, before or after it's beaten: a go is 409 `stage_locked`,
  "Only Hissy Fitz is here. Mine on another stage.", and costs nothing. The boss is there from the moment the stage before is
  cleared, and the player chooses when to fight. Meanwhile the stages before it can be mined as always (STAGE-8).
  *Why `stage_locked`:* installed pages show its message (BE-7).
- **BOSS-3** A win gives the boss's item, every time. The first also opens the next stage, saved in the same write as the win. A
  boss on a stage already cleared can be fought again by going back to that stage, and opens nothing. Players who were past a
  boss's stage before there were bosses keep their stage, and can go back and fight the ones they passed.
  *Why every time:* players can sell one now and still earn another if the items get a use in crafting.
- **BOSS-4** Starting a fight takes and needs what a delve does (DELVE-6): 409 `too_tired`, `no_sword`, `no_tool_picked` or
  `in_battle`. On a stage not reached yet it's 409 `stage_locked`; no such boss, 404.
- **BOSS-5** A boss's health, offense, defense, initiative and damage are its own numbers (`balance.bosses`) and never grow. Each
  has two moves, as in COMBAT-18: Hissy Fitz has Snake Snap and Stony Stare, Rusty Hinges Creaky Clobber and Door Slam,
  Scorchibald Belly Bump and Hot Breath, Seymour Lots Club Bonk and Evil Eye, Sir Mortimer Gloom Gloomy Slash and Knight Night,
  Count Snackula Fork Poke and Midnight Snack, Tara Rasque Mane Event and Sting Operation, Lichard Staff Whack and Grave Mistake.
  *Why these numbers:* about 6 fights in 10 are won at full health and energy with no food (the user's choice, 2026-12-23), by
  simulation, at the level a player likely has by then (3 for the first, then 4, 5, 5, 6, 7, 7 and 8) in a Sword and armor of Stone,
  Copper, Iron, Gold, Diamond, Darksteel, Mythreal and Adamantine. A level behind wins about 46%, a level ahead about 72%. A test
  plays them: when health, tools or levels change, it says which boss to look at again.
- **BOSS-6** Losing and running are as in any battle (COMBAT-6, COMBAT-10) and open nothing. There's no limit on tries, and each
  finds the boss at full health.
- **BOSS-7** Stages 90, 100 and on have no boss.

## Ideas / not now

- The items as crafting materials (the user, 2026-12-23: "might be crafting soon").
- The same eight again, stronger, on 90 and on (offered 2026-12-23; the user chose none for now).
- Bosses for fishing and foraging, whose later stages have nothing new to guard yet.
