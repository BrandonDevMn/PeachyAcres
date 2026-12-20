# 007 Peachyville

**Status:** Built (2026-12-18, v0.12; on-device check pending)
**Last updated:** 2026-12-18

## Goal

The Crossroads gets its first menu item: going to Peachyville, the town. Peachyville is a new
menu that says "Coming soon" for now.

## Decided with the user (2026-12-18)

- First Crossroads item: something like "Go to Peachyville", with the Peachyville icon
  (`docs/art/reference/007-peachyville-icon-reference.png`: a town square with a fountain, a town hall
  with a bell tower and clock, a fruit shop, a tavern, a notice board, a market cart).
- It opens the Peachyville menu, which shows "Coming soon".
- **Menu items are rows:** icon, name, and one line of description. This is the pattern for all
  menus from now on.

## Rules

1. **Menu item rows.** Each item is one full-width button: the icon (56 points, rounded) at the
   left, the name in bold, one line of description under it, and a "›" at the right. At least
   44 points tall. Items are listed top to bottom.
2. **The Crossroads** lists one item:
   - Name "Go to Peachyville", description "The town square, shops and neighbours", Peachyville icon.
   Under the list, small text: "More paths coming soon." (replaces the old "Coming soon").
3. **Peachyville** is a menu (spec 005 top bar): left your icon, middle a small "‹ Crossroads"
   button above "Peachyville", right the Peachyville icon, which opens its info pop-up (spec 006).
   Content: "Coming soon".
4. **Peachyville pop-up text:** "Peachyville is the town down the road from your farm. Soon you
   will shop, trade and meet your neighbours here."
5. **"‹ Crossroads"** goes back to the Crossroads. Your icon still opens your page from Peachyville.
6. **Farm closed** (database down): the Crossroads shows the closed message instead of the list.

Changed 2026-12-18 (v0.13): the "‹ Crossroads" button left the top bar. Peachyville's bar shows
"Peachy Acres" above "Peachyville", and the back row is the first content row (spec 006 changes).

Changed 2026-12-18 (spec 017): "Go to {farm name}" is now the first Crossroads row; Peachyville is
second.

### Icon

Cut from the reference art like the Crossroads icon (rounded tile, transparent corners):
`frontend/public/menus/peachyville.png`.

## Edge cases

- Peachyville is a menu, so it uses the menu top bar (spec 005) with the info pop-up (spec 006).
- The Crossroads' "Coming soon" message has to change now that it has an item.

## Acceptance criteria

- [x] AC-1: The Crossroads shows a "Go to Peachyville" row with its icon and description, and
      "More paths coming soon." under the list.
- [x] AC-2: Tapping the row opens Peachyville: "‹ Crossroads" above "Peachyville", the Peachyville
      icon at the right, "Coming soon" in the content.
- [x] AC-3: The Peachyville icon opens its pop-up with the Peachyville text.
- [x] AC-4: "‹ Crossroads" returns to the Crossroads; your icon opens your page from Peachyville.
- [x] AC-5: Rows and buttons are at least 44 x 44 points.
- [x] AC-6: With the database down, the Crossroads shows the closed message and no rows.

Tests: `frontend/tests/peachyville.test.tsx`. Row: `frontend/src/components/MenuItemRow.tsx`. Icon:
`frontend/scripts/make-menu-icons.py` (now cuts both menu icons).

## Open questions

1. ~~How items look~~ Answered 2026-12-18: rows with icon, name and one line.
2. **To confirm at approval:** the wording below.

Changed 2026-12-18 (spec 020): "Go fishing" is the third Crossroads row.
Changed 2026-12-18 (spec 023): Peachyville lists Gill McReel instead of "Coming soon".

Changed 2026-12-18 (spec 026): Rocky McPebble is listed after Gill.

Changed 2026-12-18 (spec 030): Petunia McSprout is listed third.
