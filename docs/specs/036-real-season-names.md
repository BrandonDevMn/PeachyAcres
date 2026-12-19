# 036 Real season names

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

The user asked to rename the four seasons to real ones: **Sprong → Spring, Soomer → Summer,
Fumble → Fall, Winturr → Winter** ("Fall", not "Autumn", the user's choice). Everything else
about the calendar (spec 019) stays: 4 months of 30 days, years from 1, time moves only by
sleeping.

## Rules

1. Every name a player sees uses the new ones: the HUD date ("Spring · Day 1 · Year 1"), the
   morning, the sleep pop-up, the farm banner and slot sheets, the Crossroads lines, item facts
   in the Bag, the info pop-ups, Petunia's bio and her Winter line ("Winter. Ugh. Don't get me
   started. Come back in Spring!"), and the server's messages (spec 011 lets a `message` change).
2. **The ids stay** (`sprong`, `soomer`, `fumble`, `winturr`): they are in the API (`date.month`),
   the database's calendar math and the icon file names (`month-sprong.png`). Spec 011 forbids
   changing a field's values within v1, and installed apps run old pages. Only the names change.
3. The names live in one shared list (`backend/src/shared/months.ts`) used by the server and the
   app, so they can't drift apart.
4. Old specs keep their history as written; spec 019 gets a "Changed" note.

## Acceptance criteria

- [x] AC-1: The shared list says Spring, Summer, Fall, Winter; the app and the server use it.
- [x] AC-2: No screen or server message says Sprong, Soomer, Fumble or Winturr.
- [x] AC-3: The API still sends `"month": "sprong"` and so on (pinned by the existing tests).

## Notes from building

- Approved by the user on 2026-12-18 ("all changes look good, do all the work").
- Tests: the calendar test pins the shared list; every test that showed a season name now uses
  the new ones; the API tests still pin `"month": "sprong"`.
