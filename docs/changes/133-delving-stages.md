# 133 Delving's levels are stages

**Status:** Draft (queued by the user, 2026-12-23)
**Touches:** `docs/design/delving.md`, `docs/ux/delving.md`, `docs/ux/battle.md`, the library

## Goal

Delving says "Stage 12" where it says "Level 12", like fishing, mining and foraging (STAGE), so "level" only means skills and the farmer.

## Rules

- **DELVE-2**, **DELVEUI-2**, **BATTLEUI-5** (changed): "Stage 12", "Stage 13 is open!", "You haven't reached that stage yet."

## Tech notes

Words only. The API and the database keep `level` (BE-7).

## Open questions

- The monster's own "Lvl 12": keep it, or drop it now that the page says the stage?
- "Your deepest", or "Furthest"?
