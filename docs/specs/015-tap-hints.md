# 015 Tap hints for the top-bar icons

**Status:** Superseded by 031
**Last updated:** 2026-12-18


> **Changed:** Superseded by spec 031 (2026-12-19): the You tab replaced the top-left icon, so the hint and its code were removed.

## Goal

Players don't know that their icon (top left) opens their page, or that the menu icon (top right)
explains the menu. Make both icons look like buttons, and show new players once where their page is.

## Decided with the user (2026-12-18)

- A ring on both top-bar icons, plus a one-time "Tap to see your page" hint.

## Rules

1. **Ring.** On every menu screen (spec 005 top bar), both icons get a 2-point white ring and a
   soft shadow, so they read as buttons and not as pictures. Pressing one shrinks it a little like
   every other button (spec 014 rule 5).
2. **One-time hint.** On the Crossroads, a small white speech bubble points up at your icon:
   "Tap to see your page". It fades in 0.5 seconds after the Crossroads appears.
3. **The hint goes away for good** the first time the player opens their page, by the icon or by
   tapping the bubble (which also opens their page). It does not come back on that device.
4. **Saved on the device only.** "Hint seen" is stored in the browser (local storage), not on the
   server: it's a screen preference, not game state. A new phone or a reinstall shows it once more.
5. **Not elsewhere.** The hint shows only on the Crossroads, never during sign-in, character or
   farm setup, or on the offline, slow-down or reload screens.
6. **Reduce Motion** (spec 014 rule 6): the bubble appears without moving.

## Data

None on the server. Browser storage key `peachy:hint:your-page` = `"seen"`.

## API

None.

## UI

Top bar (spec 005): both icons get the ring. Crossroads: the bubble under the left icon.

## Edge cases

- Storage blocked or failing: the hint shows until the player opens their page in that session,
  and nothing breaks.
- Players who already use their page see the hint once more after this release, then never again.
- The bubble must not cover the first row or the menu title on the smallest iPhone (375 points wide).

## Acceptance criteria

- [x] AC-1: Both top-bar icons have the white ring and shadow on every menu screen.
- [x] AC-2: A first visit to the Crossroads shows "Tap to see your page" pointing at your icon.
- [x] AC-3: Opening your page (icon or bubble) hides the hint, and it doesn't come back after a
      reload.
- [x] AC-4: The hint never shows on other menus or on setup, offline, slow-down or reload screens.
- [x] AC-5: With storage failing, the hint still works for the session and nothing breaks.
- [x] AC-6: With Reduce Motion on, the bubble appears without moving.

Tests: `frontend/tests/tap-hints.test.tsx`. Code: `frontend/src/pwa/hints.ts`, the bubble and rings in `frontend/src/components/AppShell.tsx`.
The bubble sits at the top of the page (not over it), so it pushes the rows down instead of
covering the first one.

## Open questions

None. Approved as written.
