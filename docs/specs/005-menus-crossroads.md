# 005 Menus and the Crossroads

**Status:** Draft
**Last updated:** 2026-12-18

## Goal

The game is played through menus. Every menu screen has the same top bar: the player's icon at
the top left and the current menu's icon at the top right. The main menu is the Crossroads. For
now it is empty and says "Coming soon".

## Decided with the user (2026-12-18)

- Top left of the top bar: always the player's character icon (spec 003).
- Top right: the icon of the menu the player is in.
- The main menu is called the Crossroads. Its icon: a signpost at a dirt crossroads with fences,
  a tree, a lantern post, sunflowers, berries and a barrel
  (`docs/specs/art/005-crossroads-icon-reference.png`).
- The Crossroads starts empty with a "Coming soon" message.
- It replaces the "The farm is open!" placeholder after sign-in and setup.
- **Middle of the top bar: the menu's name** ("Crossroads"), with the version on a small line
  under it.

## Rules

Draft. Waiting on the open questions.

## Edge cases

- The top bar already holds the title, the version and the temporary height readout (spec 001,
  AC-15, parked issue 001). With two icons added it gets crowded.
- Specs 003 and 004 said changing name and icons "comes with the first menu spec". This is that
  spec, but the user wants the menu empty for now.
- The server's "farm is closed" (database down) message still needs a place.

## Acceptance criteria

Written once the open questions are answered.

## Open questions

1. ~~Middle of the top bar~~ Answered 2026-12-18: the menu's name, version under it.
2. What happens when the player taps their icon (top left)?
3. What happens when the player taps the menu icon (top right)?
4. Changing name and icons: in this spec, or later?
5. The temporary height readout in the top bar: remove it now?
