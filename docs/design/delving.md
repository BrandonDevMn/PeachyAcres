# Delving

Rule prefix: `DELVE` · Numbers: `balance.delving`, `balance.combat` · Code: `backend/src/game/delving.ts`,
`routes/delving.ts`, `shared/delving.ts` · The fights: [combat.md](combat.md) · Screen: [ux/delving.md](../ux/delving.md)

Going down a dungeon, one fight at a time. The API and code still say `level` for a stage (BE-7). The fourth activity, beside fishing, mining and foraging.

## Rules

- **DELVE-1** The dungeon is Mosslantern Depths (the user's name). It's open all year.
- **DELVE-2** It goes down in stages, 01, 02 and on, with no last one, shown like the other activities' ("Stage 05"). A win on the deepest
  stage opens the next, saved in the same write as the win. Stages are never lost: not by losing, running or sleeping.
- **DELVE-3** A fight is with one of the enemies (COMBAT-2), each as likely. Every stage draws from the same ones for now.
- **DELVE-4** The enemy is as strong as the stage; no number of its own is shown. Its health is `balance.delving.healthBase` + `balance.delving.healthPerLevel`
  for each stage; every `balance.delving.strongEvery`th stage holds a stronger one, with `balance.delving.strongTimes` the
  health. Its other stats grow too (COMBAT-17); its drop doesn't change.
- **DELVE-5** A player can fight at any stage they've reached: each fight at a cleared one gives its drop and XP as always, and
  opens nothing. One not reached yet is 409 `stage_locked`, "You haven't reached that stage yet." A fight that names no stage is at the deepest.
- **DELVE-6** Starting a fight takes `balance.delving.startEnergy`, and needs enough left for one Attack (COMBAT-12): with less, 409 `too_tired`. It needs a Sword in use (409 `no_sword` or
  `no_tool_picked`) and no battle going on (COMBAT-3).

## Ideas / not now

- Minions on 01 to 04 and bosses on every fifth stage, each with their own look (the user, 2026-12-23: "for now this will just be
  pick a random monster from the monsters we already have").
