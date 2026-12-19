# 034 UX modernization, phase 4: welcome, night and seasons, accessibility

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

The last phase of the UX/UI handoff (`docs/ux-handoff/UX-IMPLEMENTATION.md` sections 8, 9 and
12): a warmer first visit, a sleep that tells you what the new day brings, and the remaining
accessibility polish. Same sign-in (passkeys, spec 002), same rules, no server changes.

## Rules

### Welcome and setup (specs 002 to 004)

1. **Welcome.** The sign-in screen shows the Crossroads wordmark (spec 031: "Peachy Acres" with
   the swoop around the peach) above "Welcome to your new farm." Its buttons and its passkey line
   stay as they are.
2. **Steps.** The character and farm screens say "Step 1 of 2" and "Step 2 of 2" above their
   titles.
3. **Your choice, big.** Above each picker, the chosen picture shows large (128 points) with the
   name under it (the character's name, or the farm's name and its look, such as "Cottage").
   The chosen tile in the grid gets a terracotta ring and a white check in a terracotta circle
   in its corner, and stays `aria-pressed`.
4. **The button stays reachable.** "Start farming" and "Move in" stick to the bottom of the
   screen while the grid scrolls, on a cream band.

### Sleep and the new day (spec 022)

5. **Before you sleep** (the confirm sheet), under today's line about energy and the date:
   - "{n} crops still need water today." when some growing crops haven't been watered.
   - On day 30 only, when crops are still growing: "Tomorrow is a new season. Crops that aren't
     ripe will wither." (spec 029's rule).
   - Nothing else; if the field can't be read, these lines are left out.
6. **Tap to wake.** A tap on the night ends it as soon as the server has answered (the night
   still never shows less than the server's answer).
7. **The morning** says "Good morning!" and the date as "Sprong · Day 9 · Year 1". On the first
   day of a month it also shows the month's icon large and:
   - "A new season: Soomer!" ("A new year: Year 2!" when Sprong begins a new year, above it),
   - "Open now: Sizzlewater Pond and Sizzlepeak Tunnel",
   - "Peaches grow this season." or, in Winturr, "The ground is frozen this season."

### Accessibility

8. **Focus you can see:** every button, link and field shows a 3-point terracotta outline when
   reached with a keyboard or switch control (`:focus-visible`), not when tapped.
9. **Text size** stays fixed, as today (user, 2026-12-18: not following the iPhone's Text Size
   setting).
10. Zoom stays off (spec 001 locked it for the app feel); the handoff's pinch-zoom wish is left
    for a separate decision.

## Data

None.

## API

No changes. The sleep sheet reads `GET /me/field`.

## UI

Sign-in, character and farm setup, the sleep sheet, the night, the morning; focus styles
everywhere.

## Edge cases

- Sleeping from Winturr 30 into Sprong 1 of the next year shows both the new year and the new
  season.
- The field read for the sleep sheet fails: the sheet shows only its usual line.
- Reduce Motion: the morning's season part appears without movement.

## Acceptance criteria

- [x] AC-1: The sign-in screen shows the wordmark and the welcome line; sign-in still works.
- [x] AC-2: Setup shows the steps, the big chosen picture and name, the check on the chosen
      tile, and a button that stays on screen.
- [x] AC-3: The sleep sheet shows the water line and the day-30 wither warning only when they
      apply.
- [x] AC-4: Tapping the night ends it once the server has answered, not before.
- [x] AC-5: The morning shows the new season, what is open and what grows on day 1, and the new
      year on Sprong 1 of a new year.
- [x] AC-6: Focus outlines show for keyboard focus; coverage thresholds hold.

## Notes from building

- Approved by the user on 2026-12-18 (text size stays fixed).
- The sticky button band runs to the very bottom of the screen (under the home indicator), so
  no tiles peek out below it.
- The sleep sheet's own date line keeps spec 022's wording ("Soomer 01, Year 01").
- Tests: `frontend/tests/ux-welcome-night-access.test.tsx`.

## Open questions

None.
