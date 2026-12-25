# Calendar

Rule prefix: `CAL` · Code: `frontend/src/components/CalendarScreen.tsx`, `frontend/src/comingUp.ts` ·
Game rules: [design/time.md](../design/time.md), [design/farming.md](../design/farming.md),
[design/news-board.md](../design/news-board.md)

A page for the player's own calendar: this season's days with today marked, and what's coming up.
It only shows things; time moves by sleeping.

## Rules

- **CAL-1** Calendar is a tile in the launcher's Your farm section, after Mail, with its own banner. It
  opens a page titled "Calendar".
- **CAL-2** A grid of the season's `balance.time.daysPerMonth` days, 6 to a row, headed "Fall · Year 1".
  Today is filled in and past days are faded. Only the current season shows. Days with something on
  them have its picture, and are read aloud with what it is.
- **CAL-3** Seeds that haven't sprouted, from every plot, are marked on the day they may give their first fruit if they're watered every day, today
  included (FARM-7, FARM-8), grouped by crop and day: "Pumpkin ×8 may give their first fruit". One whose season ends first isn't marked. A line
  says the days count on daily watering. The season's last day adds "Your plants die tonight." when there are any (FARM-9).
- **CAL-5** Each job on the News Board is marked on its last day (NEWS-4), and the season's last day says
  which season is next.
- **CAL-6** "Coming up" lists all of them under the grid, soonest first, with "Today", "Tomorrow" or the
  date. A job or crop that falls just after the season's end is listed with its date but isn't on the
  grid.
(CAL-4 is retired: crops that won't make it.)
- **CAL-7** Monthly blessings aren't on it.
  *Why:* they follow the real calendar, not the player's (TIME-7).

## States

It opens with what the game last knew (DS-15) and refreshes in place. If a read fails, the offline
screen shows.

## Ideas / not now

- Looking at the other seasons (offered and declined 2026-12-22).
