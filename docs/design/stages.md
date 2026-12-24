# Stages

Rule prefix: `STAGE` · Numbers: `balance.stages` · Code: `backend/src/game/stages.ts`,
`routes/stages.ts`, `routes/energy-action.ts` (the catch, in the gather's own write),
`frontend/src/components/ActivityScreen.tsx`, `src/stages.ts` (the stage picked) · Gathering itself: [gathering.md](gathering.md)

Fishing, mining and foraging each have stages: one climb with no end and nothing lost on the way.

## Rules

- **STAGE-1** Fishing, mining and foraging each have their own stage, starting at 01. Clearing 01 leads to 02 and so
  on (past a boss in the mine, STAGE-10), one count with no last stage. Players see two digits until 100 (`shared/stages.ts`).
- **STAGE-2** A stage takes `balance.stages.catchesPerStage` catches. A catch is a go on the furthest
  stage that finds something, however many items it brings back. A miss doesn't count, and never sets
  you back. The catch is saved in the same write as the find and its energy (GATHER-6).
- **STAGE-3** A stage changes the chance of a find (STAGE-6) and what can be found (GATHER-10). Not the costs, and
  clearing one gives no reward of its own.
- **STAGE-4** Stages never go back: not with the season, and not with a miss.
- **STAGE-5** Each activity's page shows its stage and the way to the next: "Stage 03" and "4/10
  catches" ("finds" for mining and foraging), with a bar. Clearing a stage shows a toast, "Fishing
  stage 04!".
- **STAGE-6** Every `balance.stages.harderEvery` stages take `balance.stages.harderBy` points off that
  activity's chance, spread out so it's never more than one more a stage: none at 01 and 02, 1 at 03, 2 at 04 and 05, 6 at 11. It comes off the whole sum (skill, tool and
  blessing) before the `balance.skills.maxChance` limit, and the result is never below
  `balance.stages.lowestChance`.
  *Why before the limit:* points above 100 still help a skilled player at late stages.
  *Why this fast:* the user's choice (2026-12-23): a new tool (SKILL-10) wins back most of what ten stages take, and skill has to do the rest.
  *Why fishing and foraging too:* the user's choice (2026-12-23), knowing their later stages have nothing new yet.
- **STAGE-7** A player can gather at any stage they've reached, never past the furthest.
  02 opens only when 01 is cleared, and so on. A go at a stage not reached yet is 409
  `stage_locked`, "You haven't reached that stage yet.", and costs nothing. A go that names no stage,
  as from an older page, is at the furthest.
- **STAGE-8** A find on a cleared stage gives its items and skill XP, and costs energy and tool wear, as
  always. It doesn't count as a catch: only finds on the furthest stage lead to the next.
  *Why:* otherwise the easy 01 would be the quickest way up (the user's choice, 2026-12-22).
- **STAGE-9** The API says a stage as a `world` and a `stage` in it, `balance.stages.stagesPerWorld` to a world: 23 is
  world 3, stage 3. `stages.season` is still written, and nothing reads it.
  *Why:* installed pages from before the single count read and send it (BE-7).

- **STAGE-10** In the mine, a boss's stage (BOSS-1) has no catches of its own: the win stands for all of them and leads to the
  next stage. No catch counts past the stage before it until then, however many goes come at once. The API says
  `bossWaiting` on that stage, with all its catches made.
  *Why the catches say 10 of 10:* pages from when these stages could be mined show the fight then (BE-7).

## Ideas / not now

- A saved best, and comparing bests with guildmates (offered and declined 2026-12-22).
- Bigger hauls, or a reward for clearing a stage (rewards offered and declined 2026-12-22).
