# Stages

Rule prefix: `STAGE` · Numbers: `balance.stages` · Code: `backend/src/game/stages.ts`,
`routes/stages.ts`, `routes/energy-action.ts` (the catch, in the gather's own write),
`frontend/src/components/ActivityScreen.tsx` · Gathering itself: [gathering.md](gathering.md)

Fishing, mining and foraging each have stages: how far can you go before the season ends?

## Rules

- **STAGE-1** Fishing, mining and foraging each have their own stage, starting at 1-1. Clearing 1-1
  leads to 1-2 and so on; the last stage of a world, `balance.stages.stagesPerWorld`, leads to the
  next world's first (1-10, then 2-1). There is no last world.
- **STAGE-2** A stage takes `balance.stages.catchesPerStage` catches. A catch is a go that finds
  something, however many items it brings back. A miss or a monster doesn't count, and never sets
  you back. The catch is saved in the same write as the find and its energy (GATHER-6).
- **STAGE-3** Stages change nothing else: not the finds, the chances, the costs or the monsters, and
  clearing one gives no reward.
  *Why:* the first version is only "see how far you can go" (the user's choice, 2026-12-22).
- **STAGE-4** All three go back to 1-1 when the season changes. How far you got isn't kept.
- **STAGE-5** Each activity's page shows its stage and the way to the next: "Stage 1-3" and "4/10
  catches" ("finds" for mining and foraging), with a bar. Clearing a stage shows a toast, "Fishing
  stage 1-4!".

## Ideas / not now

- A saved best, and comparing bests with guildmates (offered 2026-12-22, "just reset for now").
- New finds, bigger hauls, tougher monsters or rewards at higher stages.
