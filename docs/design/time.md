# Time

Rule prefix: `TIME` · Numbers: `balance.time`, `balance.blessings` · Code:
`backend/src/game/calendar.ts`, `game/sleep.ts`, `game/blessings.ts`, `routes/sleep.ts`,
`routes/blessing.ts`, `shared/months.ts`, `frontend/src/calendar.ts`,
`components/NewsBoardScreen.tsx` · Screens: [ux/sleep.md](../ux/sleep.md)

Each player lives in their own calendar of four seasons, which only moves when they sleep. Real
time never matters for the farm, with one exception: the real month's blessing.

## Calendar

- **TIME-1** The server stores one number per player: days since they started (0 is Spring 1,
  Year 1). The date is worked out from it with `balance.time.daysPerMonth` days a month and four
  months a year: day 29 is Spring 30, day 30 is Summer 1, day 120 is Spring 1 of Year 2. The count
  never goes down. Closing the app for a week changes nothing. There is no clock, only days.
  The server sends month ids; the page shows the names.
- **TIME-2** The months are Spring, Summer, Fall and Winter, shown from one shared list
  (`shared/months.ts`). Their ids stay `sprong`, `soomer`, `fumble`, `winturr`.
  *Why:* the ids are API values, database calendar values and icon file names; changing a value
  breaks installed apps (BE-7). Only the shown names changed. Never "fix" the ids.
- **TIME-3** The date reads "Spring 11" in the footer (read aloud as "Spring 11, Year 1"), and
  "Spring · Day 11 · Year 1" everywhere else it's written out. Each month has its own icon
  (`month-<id>`).

## Sleep

- **TIME-4** The farm page has a "Sleep" row ("Rest until tomorrow"). It asks first (ux/sleep.md).
  A player can sleep any time, as often as they like: the cost is a day. No sleeping during a
  battle.
- **TIME-5** Sleeping is one server write: the day count goes up `balance.time.daysPerSleep`, and
  energy and health fill to this month's maximum. In the same write the animals with a full trough
  are fed for the new day (ANIMAL, DOG-10). Nothing else changes. Pressing Sleep twice quickly sleeps once.
- **TIME-6** Seasons turn by sleeping: sleeping on day 30 wakes on day 1 of the next month;
  Winter 30 wakes on Spring 1 of the next year. The new season's places open (GATHER) and crops
  that aren't ripe wither (FARM), and gathering stages start again (STAGE-4).

## Monthly blessings

- **TIME-7** Each real month (by the server's clock, in UTC, the same moment for everyone) has one
  blessing, "Blessing of {Month}", applied by the server; game code gets the month passed in, like
  "now". "10%" means +10 percentage points (the user's choice).
- **TIME-8** The blessings (each number is in `balance.blessings`):

  | Month | Effect |
  | ----- | ------ |
  | January | Max energy grows by a tenth (`maxDivisor`) |
  | February | Max health grows by a tenth |
  | March, April, May | Fishing, foraging, mining find `findBonus` points more often |
  | June | A catch's second roll is a d100; `juneSeasonalFishFrom`+ is the pond's own fish |
  | July, August | The seasonal jewel / woodland discovery on a d10 of `rareFrom`+ |
  | September, October | After a gather that finds nothing, battles on a d20 of 1 to `septemberBattleUpTo` / `octoberBattleUpTo` |
  | November | A seed planted now starts with `novemberWateredDays` watered day, kept if it ripens in December |
  | December | Milk, eggs and dog adventures `decemberRanchingBonus` points more often (Ranching chance) |

- **TIME-9** Skill chances and blessings add up (SKILL). The January and February maximums apply on
  top of the level bonus (PLAYER-13). When the month ends, anything above the usual maximum is cut
  to it the next time the server reads the character (no timers).
- **TIME-10** The News Board (a Town tile in the launcher) shows this month's blessing by name
  with what it does in plain words (`BLESSING_TEXT`); in a month without one: "There's no blessing
  this month. Check back next month!" The rest of the board is NEWS. Nothing in the bars and no morning announcement.

## Ideas / not now

- Rejected (2026-12-19): themed blessing names, the player's own time zone, a month with no
  monsters at all.

