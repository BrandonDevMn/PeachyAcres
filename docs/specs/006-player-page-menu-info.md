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

## Edge cases

- Both icons are 40 points; tap targets must be at least 44 x 44 points.
- The pop-up must close with a button, and be readable by screen readers (a dialog).
- On the player page, the right icon belongs to the player page, so its pop-up explains the
  player page.

## Acceptance criteria

- [ ] AC-1: Tapping the player icon on the Crossroads opens the player page with "Coming soon".
- [ ] AC-2: The player page's top bar: your icon left, "‹ Crossroads" above your user name, your
      icon right.
- [ ] AC-3: "‹ Crossroads" returns to the Crossroads.
- [ ] AC-4: Tapping the menu icon opens a pop-up (a dialog) with the menu's name and its text;
      on the Crossroads the Crossroads text, on the player page the player page text.
- [ ] AC-5: "Got it", tapping outside, and Escape each close the pop-up.
- [ ] AC-6: Every tap target in the top bar and the pop-up is at least 44 x 44 points.

## Open questions

1. ~~Going back~~ Answered 2026-12-18: a back arrow in the top bar.
2. ~~Player page top bar~~ Answered 2026-12-18: "‹ Crossroads" above your name, your icon on
   both sides.
3. **To confirm at approval:** the two pop-up texts and the button wording below.
