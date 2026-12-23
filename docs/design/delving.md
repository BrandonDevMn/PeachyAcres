# Delving

Rule prefix: `DELVE` · Numbers: `balance.delving`, `balance.combat` · Code: `backend/src/game/delving.ts`,
`routes/delving.ts`, `shared/delving.ts` · The fights: [combat.md](combat.md) · Screen: [ux/delving.md](../ux/delving.md)

Going down a dungeon, one fight at a time. The fourth activity, beside fishing, mining and foraging.

## Rules

- **DELVE-1** The dungeon is Mosslantern Depths (the user's name). It's open all year.
- **DELVE-2** It goes down in levels, 01, 02 and on, with no last one, shown with two digits like stages. A win on the deepest
  level opens the next, saved in the same write as the win. Levels are never lost: not by losing, running or sleeping.
- **DELVE-3** A fight is with one of the enemies (COMBAT-2), each as likely. Every level draws from the same ones for now.
- **DELVE-4** The enemy's level is the dungeon's. Its health is `balance.delving.healthBase` + `balance.delving.healthPerLevel`
  for each level; every `balance.delving.strongEvery`th level holds a stronger one, with `balance.delving.strongTimes` the
  health. Its hits (COMBAT-5) and its drop don't change with the level.
- **DELVE-5** A player can fight at any level they've reached: each fight at a cleared one gives its drop and XP as always, and
  opens nothing. One not reached yet is 409 `stage_locked`, "You haven't reached that level yet." A fight that names no level is at the deepest.
- **DELVE-6** Starting a fight costs nothing: the Attacks do (COMBAT-12). It needs a Sword in use (409 `no_sword` or
  `no_tool_picked`) and no battle going on (COMBAT-3).
  *Why free:* the user's choice (2026-12-23), with the energy on each Attack instead.

## Ideas / not now

- Minions on 01 to 04 and bosses on every fifth level, each with their own look (the user, 2026-12-23: "for now this will just be
  pick a random monster from the monsters we already have").
- A Todos row for delving.
