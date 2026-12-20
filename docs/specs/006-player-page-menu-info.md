# 006 Player page and menu info

**Status:** Built (2026-12-18, v0.11; on-device check pending)
**Last updated:** 2026-12-18

> **Changed by 052** (2026-12-19): the info pop-up stays behind ⓘ; your page is reached from the ☰ menu and Back goes to the Crossroads.


> **Changed:** Spec 031 (2026-12-19): the top-left player icon is now the You tab, the menu icon is an ⓘ button, and back rows became a back button in the HUD. Tab first pages (Crossroads, farm, Bag, your page) have no back.

## Goal

The two top-bar icons from spec 005 become buttons. The player's icon (top left) opens their
player page. The menu icon (top right) opens a pop-up that explains the menu they are in.

## Decided with the user (2026-12-18)

- Tapping the player icon (top left) opens the player page. For now it shows "Coming soon".
- Tapping the menu icon (top right) opens a pop-up explaining the current menu.
- Changes spec 005, where both icons were pictures only.
- **Back to the Crossroads:** a back arrow in the top bar of the player page.
- **Player page top bar:** left your icon, middle a small "‹ Crossroads" back button above your
  user name, right your icon again as the page's icon.

## Rules

1. **Player icon (top left) is a button** on every menu screen, labelled "Open your page". It opens
   the player page. On the player page itself it does nothing more (you are already there).
2. **Player page.** Top bar: left your icon, middle a small "‹ Crossroads" button above your user
   name, right your icon again as the page's icon. Content: "Coming soon".
3. **"‹ Crossroads"** goes back to the Crossroads.
4. **Menu icon (top right) is a button**, labelled "About <menu name>" (for the player page,
   "About your page"). It opens a pop-up with the menu's name as its title, a short explanation,
   and a "Got it" button. "Got it", tapping outside the pop-up, or Escape closes it.
5. **Pop-up texts:**
   - Crossroads: "The Crossroads is the heart of Peachy Acres. Paths from here will lead to every
     part of your farm and beyond. New paths are coming soon."
   - Player page: "This is your page. Soon you will see your farmer and your farm here, and change
     your name and pictures."
6. **Tap targets.** Both icons stay 40 points but sit in 44 x 44 point buttons; "‹ Crossroads" and
   "Got it" are at least 44 x 44 points too.
7. Screens before the menu (sign-in, character, farm, offline) are unchanged.

## Changes (2026-12-18, v0.13, asked by the user)

- **Your page icon:** the top-right icon on your page is the waving farmer
  (`docs/art/reference/006-your-page-icon-reference.png`, `frontend/public/menus/your-page.png`), not
  your character icon. The top-left icon stays your character.
- **Back is a row, not in the top bar.** On every menu below the Crossroads, the first row of the
  content is the back row: "‹" at the left, the Crossroads icon, "Crossroads" in bold and "Back to
  the main menu" under it. Same size and style as menu item rows (spec 007), arrow on the left.
- The top bar on those menus shows "Peachy Acres" small above the title, like the Crossroads.
- Replaces rules 2 and 3 and AC-2 and AC-3 below where they differ.
- AC-7: Your page's top-right icon is the waving farmer; the bar has "Peachy Acres" above your
  user name and no back button. [x]
- AC-8: The first content row on your page and in Peachyville is the back row, arrow on the left;
  tapping it returns to the Crossroads. [x]

## Edge cases

- Both icons are 40 points; tap targets must be at least 44 x 44 points.
- The pop-up must close with a button, and be readable by screen readers (a dialog).
- On the player page, the right icon belongs to the player page, so its pop-up explains the
  player page.

## Acceptance criteria

- [x] AC-1: Tapping the player icon on the Crossroads opens the player page with "Coming soon".
- [x] AC-2: The player page's top bar: your icon left, "‹ Crossroads" above your user name, your
      icon right.
- [x] AC-3: "‹ Crossroads" returns to the Crossroads.
- [x] AC-4: Tapping the menu icon opens a pop-up (a dialog) with the menu's name and its text;
      on the Crossroads the Crossroads text, on the player page the player page text.
- [x] AC-5: "Got it", tapping outside, and Escape each close the pop-up.
- [x] AC-6: Every tap target in the top bar and the pop-up is at least 44 x 44 points.

Tests: `frontend/tests/player-page-menu-info.test.tsx`. Texts live in `frontend/src/menus.ts`; the
pop-up is `frontend/src/components/InfoDialog.tsx`; the top bar is `AppShell.tsx` (`menu` prop).
The page is app state, not a URL: reopening the app starts at the Crossroads.

## Open questions

1. ~~Going back~~ Answered 2026-12-18: a back arrow in the top bar.
2. ~~Player page top bar~~ Answered 2026-12-18: "‹ Crossroads" above your name, your icon on
   both sides.
3. **To confirm at approval:** the two pop-up texts and the button wording below.

Changed 2026-12-18: both top-bar icons have a white ring and shadow, and the Crossroads shows a
one-time "Tap to see your page" hint (spec 015). Your page ends with a Share button (spec 016).
