# 022 Sleep

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

Players go to their farm and sleep. Sleeping refills energy and health and moves their own
calendar (spec 019) ahead one day. It is the first thing that moves time, so it also turns the
seasons, and with them the open pond (spec 021).

## Decided with the user (2026-12-18)

- From their farm, the player can choose to sleep. A little animation shows, energy and health go
  back to full, and the date moves ahead 1 day.
- **Any time, as often as they like**, even with full energy. The cost is a day passing.
- **Row, confirm, night:** a "Sleep" row with a bed icon on the farm page; a sheet asks "Sleep
  until tomorrow?"; the screen fades to a starry night with floating "Z"s for about 2 seconds,
  then "Good morning! Sprong 02, Year 01".

## Rules

1. **Farm page** (spec 017): under the back row, one row: "Sleep", "Rest until tomorrow", a bed
   icon. It replaces the "Coming soon" text. The farm pop-up becomes "{Farm name} is your farm.
   Sleep here to get your energy and health back. Soon you will plant, water and harvest here."
2. **Confirm** (a sheet, spec 014): title "Sleep until tomorrow?", text "Your energy and health
   fill up, and it becomes {next date}." Buttons "Sleep" and "Not now".
3. **The server** (one request, saved at once): adds 1 to the day count, sets energy to its
   maximum and health to its maximum. It answers with the new stats and date. Nothing else
   changes (inventory, name, farm).
4. **The night:** after "Sleep", a full-screen night covers the app: dark blue, twinkling stars,
   a moon, and "Z"s floating up. It lasts about 2 seconds (longer only if the server is slow),
   then fades to "Good morning!" with the new date, and a "Start the day" button returns to the
   farm page. The top bar then shows the new date and full bars.
5. **Seasons turn by sleeping:** sleeping on day 30 of a month wakes on day 01 of the next;
   Winturr 30 wakes on Sprong 01 of the next year. Go fishing then lists the new season's pond.
6. **Reduce Motion:** no twinkling or floating; the night just fades in and out.
7. **Rate limits:** sleep counts against the player limit (spec 013). No limit of its own.

## Data

No new tables or columns: `characters.day_count`, `energy`, `health` (specs 018 and 019).

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| POST | `/api/v1/me/sleep` | none | 200 `{ "stats": PlayerStats, "date": GameDate }` | 404 `not_found` (no character), 429 |

200, not 201: sleeping is an action, nothing is created at an address.

## UI

Farm page: the Sleep row. A confirm sheet. A full-screen night, then the morning screen.

## Edge cases

- Pressing Sleep twice quickly sleeps once: the Sleep button is busy after the first press.
- If the answer fails (offline), the offline screen shows; after Try again the top bar shows
  whatever the server has (the night may or may not have happened).
- A player at a pond when another device sleeps gets 409 `out_of_season` on their next cast if
  the month turned (spec 021 edge case).
- Characters with energy max 10 (made before spec 018's change) fill to 10.

## Acceptance criteria

- [x] AC-1: The farm page shows the Sleep row with its bed icon; the pop-up has the new text.
- [x] AC-2: The Sleep row opens the confirm sheet with the next date; "Not now" closes it and
      nothing changes.
- [x] AC-3: Sleeping adds a day and fills energy and health to their maximums, saved on the
      server; the answer's shape is pinned by a test.
- [x] AC-4: Day 29 (Sprong 30) wakes on Soomer 01; day 119 (Winturr 30, Year 01) wakes on Sprong
      01, Year 02.
- [x] AC-5: The night shows for about 2 seconds, then "Good morning!" with the new date; "Start
      the day" returns to the farm page; the top bar shows the new date and full bars.
- [x] AC-6: After sleeping into a new month, Go fishing lists that month's pond.
- [x] AC-7: With Reduce Motion, no twinkle or float.
- [x] AC-8: The bed (row) and moon (night) icons are 48 x 48 pixel icons listed in `icons.ts`.

Tests: `backend/tests/game/sleep.test.ts`, `backend/tests/routes/sleep.test.ts`,
`frontend/tests/sleep.test.tsx`. Code: `backend/src/game/sleep.ts`, `backend/src/routes/sleep.ts`,
`frontend/src/components/SleepNight.tsx`, the farm page and sleep steps in `frontend/src/App.tsx`.
Icons: `frontend/scripts/draw-sleep-art.py`. The confirm sheet gained a normal (peach) tone.

## Open questions

None. Approved as written.
