# 005 Menus and the Crossroads

**Status:** Built (2026-12-18, v0.09; on-device check pending)
**Last updated:** 2026-12-18

> **Changed by 052** (2026-12-19): the menu top bar is now one row (Back or ☰, the name, ⓘ) and the Crossroads is a list of place rows.


> **Changed:** Spec 031 (2026-12-19): the menu top bar is now the HUD (name, ⓘ, Gold, date, energy and health), there is a bottom tab bar again (Explore, Farm, Bag, You), and the Crossroads rows are a 2 x 2 grid of tiles with a Today panel.

## Goal

The game is played through menus. Every menu screen has the same top bar: the player's icon at
the top left and the current menu's icon at the top right. The main menu is the Crossroads. For
now it is empty and says "Coming soon".

## Decided with the user (2026-12-18)

- Top left of the top bar: always the player's character icon (spec 003).
- Top right: the icon of the menu the player is in.
- The main menu is called the Crossroads. Its icon: a signpost at a dirt crossroads with fences,
  a tree, a lantern post, sunflowers, berries and a barrel
  (`docs/art/reference/005-crossroads-icon-reference.png`).
- The Crossroads starts empty with a "Coming soon" message.
- It replaces the "The farm is open!" placeholder after sign-in and setup.
- **Middle of the top bar:** "Peachy Acres" in small text, with the menu's name ("Crossroads")
  under it. No version number in the menu bar (changed by the user 2026-12-18, v0.10; it was
  under the menu name in v0.09).
- **Tapping the player icon does nothing yet.** It is a picture, not a button. A profile screen
  (with changing name, icons and farm) gets its own spec.
- **The menu icon is not tappable either** while the Crossroads is the only menu.
- **The temporary height readout is removed** from the top bar (spec 001 AC-15; parked issue 001
  can add it back from git history).

## Rules

1. **When.** A signed-in player with a character and a set-up farm sees the Crossroads. It
   replaces "The farm is open!".
2. **Menu top bar** (every menu screen): the player's icon at the left, in the middle "Peachy
   Acres" in small text above the menu's name, and the menu's icon at the right. No version
   number.
   Both icons are 40 points, rounded, and are pictures, not buttons. The player icon's text
   alternative is their user name; the menu icon's is the menu name.
3. **Other screens keep the plain bar** ("Peachy Acres" and the version): sign-in, character
   creation, farm setup, offline. Before a character exists there is no player icon to show.
4. **The Crossroads** shows its name "Crossroads", the Crossroads icon in the top bar, and in the
   content area the message "Coming soon".
5. **Farm closed.** If the server says the database is down, the content area shows "The farm is
   closed. Try again soon." instead of "Coming soon".
6. **Readout removed.** The height readout leaves the top bar (spec 001 AC-15 retired).

### Icon

The Crossroads icon is cut from the reference art (rounded tile, corners made transparent),
saved as `frontend/public/menus/crossroads.png`.

## Edge cases

- Specs 003 and 004 said changing name and icons "comes with the first menu spec". The user
  moved that to a later profile spec.
- Long menu names must not push the icons off a 375 point wide phone: the name shrinks or cuts
  off with "…".

## Acceptance criteria

- [x] AC-1: After sign-in with a character and a set-up farm, the Crossroads shows with "Coming
      soon"; "The farm is open!" is gone. (Spec 007: the Crossroads now lists items, with "More paths coming soon.")
- [x] AC-2: The top bar shows the player's icon (alt text: their user name) at the left, "Peachy
      Acres" in small text above "Crossroads" in the middle, no version number, and the
      Crossroads icon at the right.
- [x] AC-3: ~~Neither icon is a button or link.~~ Replaced by spec 006: both icons are buttons.
- [x] AC-4: Sign-in, character, farm and offline screens keep the plain "Peachy Acres" bar.
- [x] AC-5: With the database down, the Crossroads shows "The farm is closed. Try again soon."
- [x] AC-6: The height readout is gone from every screen.

Tests: `frontend/tests/menus-crossroads.test.tsx`. Icon: `frontend/scripts/make-menu-icons.py` cuts
`frontend/art/crossroads-icon-source.png` into `frontend/public/menus/crossroads.png`. The top bar
lives in `frontend/src/components/AppShell.tsx` (`menu` prop).

## Open questions

1. ~~Middle of the top bar~~ Answered 2026-12-18: the menu's name, version under it.
2. ~~Tapping the player icon~~ Answered 2026-12-18: nothing yet.
3. ~~Tapping the menu icon~~ Nothing while there is only one menu (follows from 2).
4. ~~Changing name and icons~~ Later, in a profile spec.
5. ~~Height readout~~ Answered 2026-12-18: remove it.
6. **To confirm at approval:** the wording "Coming soon" and the icon sizes.

Changed 2026-12-18: the small "Peachy Acres" line above the menu name now shows the player's date
(spec 019), and an energy and health row sits under the title (spec 018).
