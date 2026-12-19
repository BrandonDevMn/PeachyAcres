# 046 Peachyville as a grid

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

## Goal

The town is filling up, so Peachyville's list becomes a grid.

## Decided with the user (2026-12-19)

- **Two columns of tiles**, like the Crossroads: a big picture, the name, and the short line
  ("Buys anything with fins").

## Rules (approved 2026-12-19)

1. Same order as today (Gill, Rocky, Petunia, Timber, Marnie, Bonnie, the carpenter, the News
   Board); each tile opens the same page as the row did.
2. Tiles are at least 44 points tall and VoiceOver reads "Gill McReel, Buys anything with fins".

## Acceptance criteria

- [x] AC-1: Peachyville is a two-column grid of tiles (picture, name, line) in the town's order;
  each opens the same page as before; VoiceOver reads "Name, line".

Tests: `frontend/tests/town-grid.test.tsx`.
