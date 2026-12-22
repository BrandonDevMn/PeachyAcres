# Stages

Rule prefix: `STAGE` · Numbers: `balance.stages` · Code: `backend/src/game/stages.ts`,
`routes/stages.ts`, `routes/energy-action.ts` (the catch, in the gather's own write),
`frontend/src/components/ActivityScreen.tsx`, `src/stages.ts` (the stage picked) · Gathering itself: [gathering.md](gathering.md)

Fishing, mining and foraging each have stages: how far can you go before the season ends?

## Rules

- **STAGE-1** Fishing, mining and foraging each have their own stage, starting at 1-1. Clearing 1-1
  leads to 1-2 and so on; the last stage of a world, `balance.stages.stagesPerWorld`, leads to the
  next world's first (1-10, then 2-1). There is no last world.
- **STAGE-2** A stage takes `balance.stages.catchesPerStage` catches. A catch is a go on the furthest
  stage that finds something, however many items it brings back. A miss or a monster doesn't count, and never sets
  you back. The catch is saved in the same write as the find and its energy (GATHER-6).
- **STAGE-3** Stages change only the chance of a find (STAGE-6). Not the finds, the costs or the d20 for a
  monster, and clearing one gives no reward. More misses do mean more monsters.
  *Why no reward:* they're a challenge, to see how far you can go (the user's choice, 2026-12-22).
- **STAGE-4** All three go back to 1-1 when the season changes. How far you got isn't kept.
- **STAGE-5** Each activity's page shows its stage and the way to the next: "Stage 1-3" and "4/10
  catches" ("finds" for mining and foraging), with a bar. Clearing a stage shows a toast, "Fishing
  stage 1-4!".
- **STAGE-6** Each stage before the one being played takes `balance.stages.harderPerStage` points off that
  activity's chance: 1-1 none, 1-2 once, 2-1 ten times. It comes off the whole sum (skill, tool and
  blessing) before the `balance.skills.maxChance` limit, and the result is never below
  `balance.stages.lowestChance`.
  *Why before the limit:* points above 100 still help a skilled player at late stages.
- **STAGE-7** A player can gather at any stage they've reached this season, never past the furthest.
  1-2 opens only when 1-1 is cleared, and so on. A go at a stage not reached yet is 409
  `stage_locked`, "You haven't reached that stage yet.", and costs nothing. A go that names no stage,
  as from an older page, is at the furthest.
- **STAGE-8** A find on a cleared stage gives its items and skill XP, and costs energy and tool wear, as
  always. It doesn't count as a catch: only finds on the furthest stage lead to the next.
  *Why:* otherwise the easy 1-1 would be the quickest way up (the user's choice, 2026-12-22).

## Ideas / not now

- A saved best, and comparing bests with guildmates (offered 2026-12-22, "just reset for now").
- New finds, bigger hauls, tougher monsters or rewards at higher stages (rewards offered and declined 2026-12-22).
