# 006 Player page and menu info

**Status:** Draft
**Last updated:** 2026-12-18

## Goal

The two top-bar icons from spec 005 become buttons. The player's icon (top left) opens their
player page. The menu icon (top right) opens a pop-up that explains the menu they are in.

## Decided with the user (2026-12-18)

- Tapping the player icon (top left) opens the player page. For now it shows "Coming soon".
- Tapping the menu icon (top right) opens a pop-up explaining the current menu.
- Changes spec 005, where both icons were pictures only.
- **Back to the Crossroads:** a back arrow in the top bar of the player page.

## Rules

Draft. Waiting on the open questions.

## Edge cases

- Both icons are 40 points; tap targets must be at least 44 x 44 points.
- The pop-up must close with a button, and be readable by screen readers (a dialog).
- On the player page, the right icon belongs to the player page, so its pop-up explains the
  player page.

## Acceptance criteria

Written once the open questions are answered.

## Open questions

1. ~~Going back~~ Answered 2026-12-18: a back arrow in the top bar.
2. On the player page, what is in the middle and at the right of the top bar?
3. The pop-up text for the Crossroads (and the player page).
