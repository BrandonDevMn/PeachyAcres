# 134 The launcher button shows where you are

**Status:** Draft (queued by the user, 2026-12-23, with a screenshot of Delving)
**Touches:** `docs/ux/app-shell.md` (SHELL-4, SHELL-14)

## Goal

Open, the launcher's button stays as it is: the four tiles and a down arrow. Closed, it shows the picture of the place the player is in, with a
small up arrow like the open one's down arrow.

## Rules

- **SHELL-4** (changed): closed, the button shows the open page's own tile picture and a small up arrow. VoiceOver still says "Open The Crossroads".

## Tech notes

Uses the tiles' pictures (`TILE_OF` in `App.tsx`); no new art. Icons are 48 × 48, drawn at a multiple so they stay sharp.

## Open questions

- Pages with no tile (a casino game, a library book, a guild's page, Who's playing?): their parent's picture?
- A battle: Delving's?
