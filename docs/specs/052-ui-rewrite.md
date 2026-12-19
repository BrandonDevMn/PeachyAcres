# 052 UI rewrite: one bar, one list, Back always works

**Status:** Built (on-device check pending)
**Last updated:** 2026-12-19

## Goal

The user compared the game with Farm RPG on the iPhone (two screen recordings, 2026-12-19) and
asked for a rethink: too much scrolling, a top bar that's too big, a bottom tab bar they don't
like. They like opening a place ("Go mining") and tapping Back. Farm RPG is easier to play: a
slide-out menu, dense rows, less scrolling.

This spec replaces the app shell from specs 031 (HUD, tab bar, Crossroads), 033 and 035 where
they disagree. Game rules, server, data and art don't change.

## Decisions (the user's, 2026-12-19)

- Stats live in a **footer**. The footer has **🏠 Home** on the left, the stats in the middle and
  **🎒 Bag** on the right.
- The **☰ menu** slides in from the **left**. ☰ is on the home screen; deeper pages show Back
  in that spot instead.
- A level with **one choice is skipped**: Go fishing, Go mining and The Woods open this season's
  pond, tunnel and woodland directly.
- The home screen lists **places only** ("Go to"), with each place's status on its row. No
  "Today on the farm" panel, no wordmark, no greeting.
- Scene pictures on action screens become a **short banner**.
- Keep the **warm light colours** (spec 031's palette).

## Rules

1. **Top bar**, one row, at least 44 pt tall, under the iPhone's safe area:
   - Left: "‹ Back" when the page has a parent (announced as "Back to {parent}", as before), else
     ☰ on the home screen, else nothing (a battle).
   - Middle: the page's name (centred, truncated).
   - Right: the ⓘ button for the page's info pop-up (spec 006).
   - The date, Gold, energy and health leave the top bar.
2. **Footer**, one row, at least 44 pt tall, above the home indicator, on every game page:
   - Left: **Home** (the Crossroads icon) goes to the Crossroads.
   - Middle: energy (icon and "86/100"), health (icon and "10/10"), Gold (coin and amount, once
     known) and the short date ("Spring 11", read aloud as the full date).
   - Right: **Bag** (the backpack icon) opens the Bag.
   - In a battle, Home, Bag and ☰ are hidden (spec 039: a battle ends by winning, running or
     losing). The stats stay.
   - The four tabs (spec 031 rule 4) are gone.
3. **☰ menu**: a panel that slides in from the left over a dimmed page. It lists, as rows with
   icons: Home, Your farm, Peachyville, Go fishing, Go mining, The Woods, Bag, Mailbox (with the
   count of new letters), You, Settings, and Admin for admins. Tapping a row goes there and closes
   the menu; tapping the dimmed page, the ✕ button or Escape closes it. Reduce Motion: no slide.
4. **Back** goes up one level, to the page's parent. Every page except the Crossroads and a
   battle has one. New parents: Your farm, the pond, the tunnel, the woodland, the Bag and the
   You page belong to the Crossroads. The rest are unchanged (a merchant belongs to
   Peachyville, a plot to Plots, and so on).
5. **Home screen (the Crossroads)** is one list of rows, in this order, each with its picture,
   name and status line:
   - Your farm: the farm's picture and name, status as spec 031 rule 7 ("2 crops ready",
     "3 crops need water", "All quiet", "Frozen for Winter"); a count badge for new letters.
   - Peachyville: "Visit the shops".
   - Go fishing: this season's pond name. Go mining: this season's tunnel name. The Woods: this
     season's woodland name.
6. **Rows are dense**: a 40 px picture, the name, one line of status (truncated), "›", and at
   least 44 pt tall. Lists have 8 pt between rows. Peachyville's grid tiles use 56 px pictures.
7. **No scrolling** on the Crossroads, the farm page, the You page and action screens on a
   375 × 667 pt screen or bigger. Long lists (the Bag, Peachyville, a shop, Admin) may scroll.
8. **Action screens** (pond, tunnel, woodland): the scene is a banner 120 pt tall, then the
   button right under it, then "{n} left today", then the latest find, then the tool and what
   you carry, then any help line ("You need a pickaxe" and its button).
9. **Slides** (spec 014 rule 3): going to a deeper page slides in from the right, Back slides from
   the left, Home and menu jumps crossfade. Each page keeps its scroll position. The page's name
   changes at once (no fade).
10. **No pop-in** (the user's recording, 2026-12-19): what the game already knows shows the moment
    a page opens and is then refreshed in place. The Crossroads reads the plots, the Bag, the
    barns, the coops and the letters, so the farm, the Bag and the action screens open complete;
    the ☰ menu stays drawn (hidden and out of reach) while closed, so its pictures are ready.

## Data

None.

## API

None. Frontend only.

## UI

Changes `AppShell`, `App.tsx`, `menus.ts` (parents), `MenuItemRow`, `TownGrid`, `ActivityScreen`.
Removes `tabs.ts`, the Go fishing, Go mining and The Woods in-between pages, the wordmark on the
Crossroads and the Today panel.

## Edge cases

- **New letters** used to show as a badge on the Farm tab: now on the Your farm row and the
  Mailbox row in the ☰ menu.
- **A battle in progress**: the banner leading back to it (spec 039 rule 2) stays on every page.
- **Winter's frozen field**: the Today panel said "Try fishing or mining"; the Your farm row now
  says "Frozen for Winter".
- **The iPhone's bottom strip** (issue 001): the footer is cream and runs to the bottom edge, the
  way the tab bar did. Check on the device.
- **Signed out and setup screens** have no footer and no ☰ (nothing to show yet).

## Acceptance criteria

- [x] AC-1: The top bar is one row: Back (or ☰ on the Crossroads, nothing in a battle), the
      centred name, and ⓘ. No date, Gold or bars in it.
- [x] AC-2: The footer shows Home, energy, health, Gold, the short date and Bag; Home goes to the
      Crossroads and Bag to the Bag; in a battle only the stats show. No tab bar.
- [x] AC-3: ☰ opens the menu with the listed rows (Admin only for admins, the letter count on
      Mailbox); a row goes there and closes it; the backdrop, ✕ and Escape close it.
- [x] AC-4: Back goes to the parent; the farm, pond, tunnel, woodland, Bag and You page go back to
      the Crossroads.
- [x] AC-5: Go fishing, Go mining and The Woods open this season's place directly.
- [x] AC-6: The Crossroads is a list of five place rows with real status (ripe, water, quiet,
      Winter, letters) and no wordmark, greeting or Today panel.
- [x] AC-7: Action screens show a 120 pt banner with the button right under it.
- [x] AC-8: Rows have 40 px pictures and stay at least 44 pt tall.
- [x] AC-9: No pop-in: the farm opens with its Barns and Coops rows and plot status, an action
      screen with its tool and button ready, the Bag with its items, the menu already drawn, and
      the name without a fade.

## Notes from building

- Questions were asked one at a time and answered by the user on 2026-12-19 (see Decisions).
- After the first device recording the user asked to fix "a little bit of pop in" and chose to
  keep the page slides and to let refreshed numbers update in place (rule 10, AC-9).
- Tests: `frontend/tests/ui-rewrite.test.tsx`. Older tests that pinned the tabs, the tiles, the
  wordmark, the Today panel or the in-between pages were moved to the new layout.

## Open questions

None.
