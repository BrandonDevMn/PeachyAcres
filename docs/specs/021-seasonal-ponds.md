# 021 Seasonal ponds

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

> **Changed by 052 and 053** (2026-12-19): spec 052: no pond list, Go fishing opens the season's pond; spec 053: the catch chance is 49% + the Fishing level.

## Goal

Replace the Trout pond (spec 020) with four seasonal ponds, one per month of the calendar
(spec 019). Each pond has Trout plus its own fish. Players fish at the pond of their current
season.

## Decided with the user (2026-12-18)

- **Delete the Trout pond.** Each season has its own pond, each with Trout and one exclusive fish:

  | Season (month) | Pond | Exclusive fish |
  | -------------- | ---- | -------------- |
  | Sprong | Puddlewick Pond | Bloom Bass |
  | Soomer | Sizzlewater Pond | Sunburn Trout |
  | Fumble | Tumbleleaf Pond | Pumpkin Perch |
  | Winturr | Shiverdeep Pond | Frostbite Flounder |

- Same catch roll as before: a d100, **51 or more catches a fish**.
- On a catch, a **d6**: **1 to 4 is a Trout, 5 or 6 is the pond's exclusive fish**.
- **Only this season's pond:** the Go fishing list shows just the pond for the player's current
  month. (Nothing moves time yet, so today everyone sees Puddlewick Pond.)
- **Show a d6 tumble:** after the two d10s land on a catch, a d6 tumbles for about a second, then
  the fish is revealed.

## Changed 2026-12-18: no dice on screen

The dice tumbles made players dizzy (user's report). The screen now shows one simple motion,
about 1 second: a fishing rod being cast (fishing) or a pickaxe swing (mining). Then only the
result shows: the catch or find with its picture, or the miss line. **The roll numbers are not
shown** (user's choice). The server rolls exactly as before and still sends `roll` and `d6` in
its answer (compatibility rule 1); the app just doesn't display them. Reduce Motion: no motion,
the result fades in after a short pause.

## Rules

Unchanged from spec 020: a cast costs 10 energy, caught or not; a Fishing pole is needed (never
used up); under 10 energy the button is greyed out; the server rolls and saves everything
together; fishing doesn't move time; rate limits and Reduce Motion as before.

1. **Go fishing** lists one row: the pond of the player's current month (spec 019), with its own
   icon and line:
   - Puddlewick Pond, "Spring rain and lily blossoms"
   - Sizzlewater Pond, "Warm water under the summer sun"
   - Tumbleleaf Pond, "Falling leaves on still water"
   - Shiverdeep Pond, "A hole in the winter ice"
   Under it: "A new pond opens each season." The menu pop-up becomes: "Each season has its own
   pond, with trout and one fish you can only catch there. Each cast costs 10 energy, and you
   need a fishing pole."
2. **The pond screen** is the Trout pond screen with the pond's own name, icon, scene (two
   frames, drawn in its season's look) and pop-up: "Cast a line for 10 energy. Roll 51 or higher
   to catch a fish: usually a trout, sometimes a {exclusive fish}."
3. **A cast** (server):
   1. Checks, in order: a character (404), the spot is a known pond (404), the spot is this
      season's pond (409 `out_of_season`, "This pond is closed until {month}."), a Fishing pole
      (409 `no_fishing_pole`), at least 10 energy (409 `too_tired`).
   2. Takes 10 energy and rolls the d100. On 51 or more it rolls a d6: 1 to 4 adds 1 Trout, 5 or
      6 adds 1 of the pond's exclusive fish. All saved together, never below 0 energy.
   3. Answers with the d100 roll, the d6 roll (or null on a miss), the catch (or null) and the
      new stats.
4. **On screen:** the two d10s tumble about 1 second and the d100 number shows. On a miss:
   "Nothing bit. Try again." On a catch, a d6 tumbles about 1 second more, its number shows, then
   "You caught a Trout!" or "You caught a Bloom Bass!" (with the fish picture). The top-bar
   energy drops by 10 when the d100 shows.
5. **New items**, shown in the inventory after Trout, in this order: Bloom Bass, Sunburn Trout,
   Pumpkin Perch, Frostbite Flounder (ids `bloom-bass`, `sunburn-trout`, `pumpkin-perch`,
   `frostbite-flounder`). Trout stays an item. Nothing uses fish yet.
6. **The Trout pond is gone** from the game: no row, no screen, no scene or icon.
7. **Old copies of the app** (compatibility rule 1): a page from before this release still sends
   `spotId: "trout-pond"`. The server keeps accepting it as "this season's pond" and answers the
   old shape (with the new `d6` field added), so those players keep fishing until they reload.
   Removing that alias needs a later decision.

## Data

No new tables or columns. The season comes from `characters.day_count` (spec 019).

## API

`POST /api/v1/me/fishing/casts` (spec 020), changed by adding only:

- `spotId` accepts `puddlewick-pond`, `sizzlewater-pond`, `tumbleleaf-pond`, `shiverdeep-pond`
  (and `trout-pond` as an alias for this season's pond, rule 7).
- The answer gains `d6`: the d6 roll, or null on a miss. `catch.itemId` can be the new fish.
- New error: 409 `out_of_season`.

## UI

Go fishing: one seasonal row. Pond screen: the season's pond, plus the d6 tumble on a catch.

## Edge cases

- When time starts moving (resting, later), a player standing at a pond as the month turns can
  cast once more and gets 409 `out_of_season`; the screen says so and the back row leads to the
  new season's pond.
- A trout caught at the old Trout pond stays in the inventory.
- An older page shows the new fish with no name until it reloads (as in spec 020).

## Acceptance criteria

- [x] AC-1: Go fishing lists only the current season's pond, with its icon and line; the Trout
      pond is gone.
- [x] AC-2: Each month maps to its pond and fish (pure logic, all four).
- [x] AC-3: A catch rolls a d6: 1 to 4 gives a Trout, 5 or 6 the pond's fish (pure logic at 1, 4,
      5, 6); a miss rolls no d6.
- [x] AC-4: A cast at this season's pond takes 10 energy and adds the fish; the answer (with
      `d6`) is pinned by a test.
- [x] AC-5: A cast at another season's pond is 409 `out_of_season` and changes nothing.
- [x] AC-6: `trout-pond` still works for old pages, as this season's pond.
- [x] AC-7: On screen: d10s, the d100 number, then on a catch the d6 tumble, its number and the
      fish; on a miss, no d6.
- [x] AC-8: The four new fish show in the inventory after Trout.
- [x] AC-9: New art (four pond icons, four fish, the d6, four two-frame scenes) is listed and
      preloaded; the Trout pond's icon and scene are removed.

Tests: `backend/tests/game/fishing.test.ts`, `backend/tests/routes/fishing.test.ts`,
`frontend/tests/fishing.test.tsx`. Pond list: `backend/src/shared/ponds.ts`. Art:
`frontend/scripts/draw-fishing-art.py` (one palette per season in `SEASONS`).

## Open questions

None. Approved as written. Later: when to drop the `trout-pond` alias (rule 7).
