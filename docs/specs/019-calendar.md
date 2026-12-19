# 019 Calendar

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18


> **Changed:** Spec 036 (2026-12-18) renamed the seasons Spring, Summer, Fall and Winter. The ids (`sprong` and so on) stay in the API and the database.

## Goal

Each player lives in their own time, separate from every other player and from real time. The
date shows in the top bar. For now nothing moves it forward; actions such as resting will, in
their own specs.

## Decided with the user (2026-12-18)

- Four fictional months, in order: **Sprong, Soomer, Fumble, Winturr**. 30 days each, 4 months a
  year (120 days a year).
- Every player starts on Sprong 01, Year 01.
- Each player's calendar is their own; one player's time never moves another's.
- Time only moves when the player does certain actions (resting first, later). **Day only**: no
  clock and no parts of the day.
- **Top bar:** "{month icon} Sprong 01, Year 01" replaces the small "Peachy Acres" line above the
  menu name.
- **Month icons:** Claude draws 48 x 48 pixel art: Sprong a pink blossom, Soomer a sun, Fumble an
  orange leaf, Winturr a snowflake.

## Rules

1. **Counting days.** The server stores one number per player: how many days have passed since
   they started (0 on Sprong 01, Year 01). The date is worked out from it:
   - year = days ÷ 120, rounded down, + 1
   - month = the (days mod 120) ÷ 30, rounded down, -th month (0 Sprong, 1 Soomer, 2 Fumble,
     3 Winturr)
   - day = days mod 30 + 1
   So day 29 is Sprong 30, day 30 is Soomer 01, day 119 is Winturr 30, Year 01, and day 120 is
   Sprong 01, Year 02.
2. **Only forward.** The day count never goes down. Nothing moves it yet; resting (a later spec)
   will be the first action that does.
3. **Real time doesn't matter.** Closing the app for a week changes nothing.
4. **The server owns it** (architecture rules). The app only shows it.
5. **Format.** "Sprong 01, Year 01": the month name, the day with two digits, a comma, "Year"
   and the year with at least two digits (Year 100 shows as "Year 100").
6. **Top bar.** On every menu screen the small line above the menu name shows the month icon
   (16 points) and the date, in place of "Peachy Acres". Screens without the menu bar (sign-in,
   setup, offline, slow-down, reload) still show "Peachy Acres" as today.
7. **Read aloud** (VoiceOver): "Sprong 1, Year 1".

## Data

Migration `0007_calendar.sql` adds `day_count INTEGER NOT NULL DEFAULT 0` to `characters`. Every
existing character starts on Sprong 01, Year 01 (compatibility rules 3 and 4; applied live before
the code).

## API

No new endpoint. `GET /api/v1/me/character` (and the profile save) gets a new field:

```json
{ "character": { "...": "...", "date": { "dayCount": 0, "year": 1, "month": "sprong", "day": 1 } } }
```

`month` is one of `sprong`, `soomer`, `fumble`, `winturr`; the app shows the names.

## UI

Top bar: the date line above the menu name.

## Edge cases

- The smallest iPhone (375 points): "Winturr 30, Year 100" fits beside both top-bar icons.
- An old copy of the app ignores `date` and still shows "Peachy Acres".
- The menu name line is unchanged; long names still cut off with "…".

## Acceptance criteria

- [x] AC-1: A new character, and every existing one after the migration, is on day 0: Sprong 01,
      Year 01.
- [x] AC-2: Day counts map to dates as in rule 1 (0, 29, 30, 119, 120, 479 and more), tested in
      pure logic.
- [x] AC-3: `GET /api/v1/me/character` and the profile save answer with `date`, shape pinned by a
      test.
- [x] AC-4: Every menu screen shows the month icon and "Sprong 01, Year 01" above the menu name,
      in place of "Peachy Acres".
- [x] AC-5: Each month shows its own icon and name; years over 99 show in full.
- [x] AC-6: Screens without the menu bar still show "Peachy Acres".
- [x] AC-7: VoiceOver reads "Sprong 1, Year 1".
- [x] AC-8: The four month icons are 48 x 48 palette PNGs listed in `frontend/src/icons.ts`.

Tests: `backend/tests/game/calendar.test.ts`, `backend/tests/routes/calendar.test.ts`,
`frontend/tests/calendar.test.tsx`. Code: `backend/src/game/calendar.ts`, `frontend/src/calendar.ts`,
the date line in `frontend/src/components/AppShell.tsx`. Icons: `frontend/scripts/draw-month-icons.py`.
Migration 0007 applied live on 2026-12-18 before the code.

## Open questions

1. **Later, not now:** what moves time (resting first), and whether anything happens when a month
   or year turns over (seasons for crops, birthdays, festivals).
