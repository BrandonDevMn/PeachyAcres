# 020 Go fishing: Trout pond

**Status:** Built (2026-12-18); the Trout pond is replaced by the seasonal ponds of spec 021.

> **Changed by 052 and 053** (2026-12-19): spec 052: Go fishing opens this season's pond directly (no spots menu) and Back goes to the Crossroads; spec 053: a cast finds something on 49% + the Fishing level (50% at level 1) and gives 1 Fishing XP.
The casting rules here still apply.
**Last updated:** 2026-12-18

## Goal

The first gameplay. A "Go fishing" path on the Crossroads lists the places to fish; the first and
only one is the Trout pond. There the player casts: two dice tumble, the server rolls 1 to 100,
and 51 or more catches a Trout, which goes into the inventory. Every cast costs 10 energy.

## Decided with the user (2026-12-18)

- A "Go fishing" path on the Crossroads that lists fishing places. The only one: **Trout pond**.
- Trout pond opens the fishing mini game: the top half of the screen is the pond, a Fish button
  at the bottom.
- A cast shows **two d10 dice** tumbling. **The dice are just for show**: the result is one roll
  from 1 to 100 (a d100). **51 to 100 catches a Trout**, added to the inventory. 1 to 50 catches
  nothing.
- **Every cast costs 10 energy**, caught or not.
- **Less than 10 energy: can't fish.** The Fish button is greyed out: "Too tired to fish. You
  need 10 energy."
- **A Fishing pole is needed** in the inventory. It is never used up. Without one: "You need a
  fishing pole." (The user's test character has none, so it can't fish.)
- **Messages:** a catch says "You caught a Trout!" with the trout picture; a miss says "Nothing
  bit. Try again." The roll number shows too.
- **Art:** Claude draws pixel art (Go fishing icon, Trout pond icon, the pond scene, the two d10s,
  the Trout item). Light motion: the pond ripples, the dice tumble for about 1 second.

## Changed 2026-12-18: no dice on screen

The dice tumbles made players dizzy (user's report). The screen now shows one simple motion,
about 1 second: a fishing rod being cast (fishing) or a pickaxe swing (mining). Then only the
result shows: the catch or find with its picture, or the miss line. **The roll numbers are not
shown** (user's choice). The server rolls exactly as before and still sends `roll` and `d6` in
its answer (compatibility rule 1); the app just doesn't display them. Reduce Motion: no motion,
the result fades in after a short pause.

## Rules

1. **Crossroads.** A third row after Peachyville: "Go fishing", "Ponds to cast a line in", the
   Go fishing icon (a rod and a hooked fish). Under the list, "More paths coming soon." stays.
2. **Fishing spots menu** ("Go fishing"): menu top bar (spec 005) with the Go fishing icon at the
   right; its pop-up: "Places to fish. Each cast costs 10 energy, and you need a fishing pole.
   More spots are coming soon." Content: the back row to the Crossroads, then one row: "Trout
   pond", "Calm water, full of trout", the Trout pond icon. Under it: "More spots coming soon."
3. **Trout pond screen**: menu top bar titled "Trout pond", Trout pond icon at the right; its
   pop-up: "Cast a line for 10 energy. Roll 51 or higher and you catch a trout." Content, top to
   bottom:
   - the back row to "Go fishing";
   - the pond scene, filling about the top half of the screen (it gently ripples);
   - the result area (empty until the first cast);
   - the Fish button, full width, at least 44 points tall, with "10 energy" under its label.
4. **A cast**, when the Fish button is pressed:
   1. The app asks the server to cast. The button is busy; a second press does nothing.
   2. The server checks, in this order: a character (else 404 `not_found`), a Fishing pole in the
      inventory (else 409 `no_fishing_pole`), at least 10 energy (else 409 `too_tired`).
   3. It takes 10 energy, rolls a whole number from 1 to 100 (each equally likely), and on 51 or
      more adds 1 Trout. The energy, the roll and the trout are saved together or not at all.
      Two casts at once can never take energy below 0.
   4. It answers with the roll, the catch (or none) and the new energy and health.
   5. The app tumbles the two dice for about 1 second (even if the answer comes sooner), then
      shows the roll number and the message: "You caught a Trout!" with the trout picture, or
      "Nothing bit. Try again." The top-bar energy goes down by 10.
5. **Can't fish** (the app checks the player's energy and inventory too, so the button is greyed
   out before pressing): under 10 energy, "Too tired to fish. You need 10 energy."; no pole,
   "You need a fishing pole." If the server still refuses (409), the same message shows.
6. **Trout** is a new item: id `trout`, name "Trout". It shows in the inventory after the
   Fishing pole. Nothing uses it yet (selling and eating come later).
7. **Time doesn't move.** Fishing doesn't change the calendar (spec 019).
8. **Reduce Motion** (spec 014): the pond doesn't ripple and the dice don't tumble; the result
   shows after a short fade.
9. **Rate limits** (spec 013): casts count against the player limit (120 a minute). No limit of
   their own.

## Data

No new tables. A cast changes `characters.energy` and the `inventory` row for `trout`.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| POST | `/api/v1/me/fishing/casts` | `{ "spotId": "trout-pond" }` | 200 `{ "roll": 74, "catch": { "itemId": "trout", "quantity": 1 } \| null, "stats": PlayerStats }` | 400 `bad_request`, 404 `not_found` (unknown spot or no character), 409 `no_fishing_pole`, 409 `too_tired`, 429 |

200, not 201: a cast is an action, nothing new is created at its own address. `no_fishing_pole`
and `too_tired` join spec 011's error codes (additive).

## UI

Crossroads: a new row. New menu pages: "Go fishing" and "Trout pond" (slides like every other).

## Edge cases

- An older copy of the app (before this release) shows a trout tile with no name until it
  reloads; it doesn't break.
- The top-bar energy must match the server after every cast, including a refused one (409 answers
  carry no stats; the app re-reads the character).
- Going offline mid-cast: the offline screen shows; the cast may or may not have happened; after
  Try again the energy and inventory show what the server has.
- Leaving the pond while the dice tumble: the result is not shown, but the cast still counts.
- Health is not used by fishing.

## Acceptance criteria

- [x] AC-1: The Crossroads shows "Go fishing" after Peachyville; it opens the fishing spots menu
      with its icon, pop-up, back row and one row, "Trout pond".
- [x] AC-2: Trout pond opens the pond screen: back row to Go fishing, the pond scene on the top
      half, the Fish button with "10 energy".
- [x] AC-3: The server's roll is 1 to 100; 51 to 100 catches a Trout, 1 to 50 catches nothing
      (pure logic, tested at 1, 50, 51, 100).
- [x] AC-4: A cast takes 10 energy, caught or not, and adds 1 Trout on a catch, all saved
      together; the answer's shape is pinned by a test.
- [x] AC-5: Under 10 energy the server answers 409 `too_tired` and nothing changes; the app greys
      the button out with "Too tired to fish. You need 10 energy."
- [x] AC-6: Without a Fishing pole the server answers 409 `no_fishing_pole` and nothing changes;
      the app says "You need a fishing pole."
- [x] AC-7: Two casts at the same time never take energy below 0.
- [x] AC-8: The app tumbles the dice for about 1 second, then shows the roll and "You caught a
      Trout!" (with the trout picture) or "Nothing bit. Try again."; the top-bar energy drops by 10;
      a second press while busy does nothing.
- [x] AC-9: The Trout shows in the inventory after the Fishing pole.
- [x] AC-10: Fishing doesn't change the date.
- [x] AC-11: With Reduce Motion, no ripple and no tumble.
- [x] AC-12: The new pictures are 48 x 48 pixel icons (Go fishing, Trout pond, Trout, the d10)
      plus the pond scene, listed in `frontend/src/icons.ts`.

Tests: `backend/tests/game/fishing.test.ts`, `backend/tests/routes/fishing.test.ts`,
`frontend/tests/fishing.test.tsx`. Code: `backend/src/game/fishing.ts`, `backend/src/routes/fishing.ts`,
`frontend/src/components/FishingScreen.tsx`. Art: `frontend/scripts/draw-fishing-art.py` (icons into
`frontend/art/pixel`, the two 128 x 120 pond frames into `frontend/public/scenes`, cached and preloaded
like icons). The pond is drawn nearly square so a phone's pond box shows all of it.

## Open questions

1. **Later, not now:** more spots and fish, what trout are for (selling, eating), and whether
   fishing should move time.
