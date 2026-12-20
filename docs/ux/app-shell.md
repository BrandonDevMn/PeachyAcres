# App shell

Rule prefix: `SHELL` · Code: `frontend/src/components/AppShell.tsx` (top bar, footer, ☰ menu),
`src/menus.ts` (pages, parents, ⓘ texts), `src/App.tsx` (moving between pages) · Pieces:
[design-system.md](design-system.md)

The frame around every game page: a one-row top bar, a one-row footer, a ☰ menu, and the
Crossroads as home. Back always goes to the page's parent. Easy to play one-handed, like Farm RPG:
open a place, act, tap Back.

## Pages

- **SHELL-1** Every page is in `PAGES` (`menus.ts`) with its name, ⓘ text, icon and parent. A page
  is app state, not an address: reopening the app starts at the Crossroads.
- **SHELL-6** Back goes up one level, to the page's parent. Every page except the Crossroads and
  a battle has one. Your farm, the pond, the tunnel, the woodland, the Bag and the You page belong
  to the Crossroads; the rest follow `PAGES` (a shop belongs to Peachyville, a plot to Plots).
  *Why a fixed parent, not history:* Back is always predictable.

## Top bar

- **SHELL-2** One row, at least 44 points tall, under the iPhone's safe area (FE-10):
  - left: "‹ Back" (read as "Back to {parent}") when the page has a parent; ☰ on the Crossroads;
    nothing in a battle;
  - middle: the page's name, centred, in the rounded font, on one line cut off with "…";
  - right: ⓘ, read as "About {page}".
- **SHELL-3** ⓘ opens a sheet (DS-10) titled with the page's name, its text from `PAGES`, and
  "Got it". "Got it", tapping outside or Escape closes it; other keys and taps inside don't.

## Footer

- **SHELL-4** One row, at least 44 points tall, above the home indicator, on every game page:
  Home (the Crossroads icon) at the left; in the middle energy ("86/100"), health ("10/10"), Gold
  (once known) and the short date ("Spring 11", read aloud as the full date); Bag at the right. In a
  battle only the stats show: no Home, Bag or ☰. Stats are numbers, not bars.
  *Why "Spring 11":* a three-letter month read oddly ("Fal").
- **SHELL-13** (device) The footer is cream through the home-indicator inset; below the web view
  the terracotta strip shows (FE-9).

## ☰ menu

- **SHELL-5** A panel slides in from the left over a dimmed page (no slide with Reduce Motion),
  with a row for each of: Home, Your farm, Peachyville, Go fishing, Go mining, The Woods, Bag,
  Mailbox (with the count of new letters), You, Settings, and Admin for admins only. A row goes
  there and closes the menu; the dimmed page, ✕ or Escape close it. It stays drawn while closed
  (hidden and out of reach) so its pictures are ready.

## Crossroads (home)

- **SHELL-7** One list, "Paths", of rows (DS-13) in this order:
  - Your farm: the farm's picture and name; status "{n} crops ready", else "{n} crops need
    water", else "All quiet", or "Frozen for Winter"; a badge with the count of new letters;
  - Peachyville: "Visit the shops";
  - Go fishing, Go mining, Go to The Woods: this season's pond, tunnel and woodland names. Each
    opens this season's place directly.
- **SHELL-8** If the server says the database is down, the Crossroads shows "The farm is closed.
  Try again soon." and no rows.

## Moving around

- **SHELL-9** Deeper pages slide in, Back slides out (DS-7); Home and ☰ jumps crossfade. The
  page's name changes at once. Each page keeps its scroll position.
- **SHELL-10** No pop-in: the Crossroads reads the plots, the Bag, the barns, the coops and the
  letters, so the farm, the Bag and the action screens open complete and refresh in place (DS-15).
  *Why:* pages that read their own data on opening grew rows and filled in after a moment. When a
  new page needs data, read it on the Crossroads.
- **SHELL-11** (device) Nothing scrolls on the Crossroads, the farm page, the You page and action
  screens on a 375 × 667 point screen or bigger. Long lists (the Bag, Peachyville, a shop, Admin)
  may scroll.

## Before the game

- **SHELL-12** Sign-in, character and farm setup and the offline screen have a plain bar with
  "Peachy Acres" and no pictures (the welcome has none, ONBOARD), no footer and no ☰.

## Ideas / not now

- A fifth "You" button in the footer: rejected (2026-12-19); You is in the ☰ menu.
- A bottom tab bar: rejected by the user (2026-12-19) in favour of Back and the ☰ menu.
