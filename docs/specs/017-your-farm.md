# 017 Go to your farm

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

> **Changed by 052** (2026-12-19): the farm is reached from the "Your farm" row or the ☰ menu, and Back goes to the Crossroads (no Farm tab).


> **Changed:** Spec 031 (2026-12-19): the farm is the Farm tab's first page. On the Crossroads it is the "Your farm" tile (VoiceOver still reads "Go to {farm name}").

## Goal

The Crossroads gets a path to the player's own farm, named after it. The farm opens a "Coming
soon" menu for now; farming comes later in its own spec.

## Decided with the user (2026-12-18)

- A "Go to {farm name}" row on the Crossroads that opens a coming soon page.
- It is the first row, with the line "Your home and fields". Peachyville moves to second.

## Rules

1. **Crossroads rows** (spec 007 rule 2), in order:
   - "Go to {farm name}", description "Your home and fields", icon: the farm's own picture (spec
     004, one of the 4 farm pictures).
   - "Go to Peachyville" (unchanged).
   Under the list: "More paths coming soon." (unchanged).
2. **The farm menu** uses the menu top bar (spec 005): "Peachy Acres" above the farm's name,
   your icon at the left, the farm's picture at the right. The first content row goes back to the
   Crossroads (spec 006 changes). Content: "Coming soon".
3. **Farm pop-up** (spec 006), from the farm picture: title the farm's name, text "{Farm name} is
   your farm. Soon you will plant, water and harvest here."
4. **The name and picture come from the server** (`GET /api/v1/me/farm`, already there), loaded
   with the rest of the player at start. No new endpoint.
5. **Farm closed** (database down): the Crossroads shows the closed message and no rows (spec 007
   rule 6, unchanged).

## Data

None new.

## API

None new.

## UI

Crossroads: a new first row. A new "farm" menu page, sliding in like every other (spec 014).

## Edge cases

- Long farm names: the row and the top-bar title cut off with "…" on one line, never wrap.
- If the farm name changes later (a future profile feature), the row and the menu show the new name.

## Acceptance criteria

- [x] AC-1: The Crossroads shows "Go to {farm name}" first, with the farm's picture and "Your
      home and fields", and Peachyville second.
- [x] AC-2: Tapping it opens the farm menu: the farm's name as the title, its picture at the right,
      a back row to the Crossroads, and "Coming soon".
- [x] AC-3: The farm picture opens the pop-up with the farm text.
- [x] AC-4: The back row returns to the Crossroads; your icon opens your page from the farm.
- [x] AC-5: A long farm name fits on one line with "…".
- [x] AC-6: With the database down, the Crossroads shows the closed message and no rows.

Tests: `frontend/tests/your-farm.test.tsx`. Code: `farmMenu()` in `frontend/src/menus.ts`; the farm row and page in `frontend/src/App.tsx`.

## Open questions

None. Approved as written.

Changed 2026-12-18 (spec 022): the farm page shows a Sleep row instead of "Coming soon", and the farm
pop-up mentions sleeping.

Changed 2026-12-18 (spec 029): the farm page shows "Your field" under the Sleep row.
