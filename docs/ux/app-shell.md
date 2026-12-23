# App shell

Rule prefix: `SHELL` · Code: `frontend/src/components/AppShell.tsx` (top bar, footer, launcher),
`src/menus.ts` (pages, names, parents), `src/App.tsx` (moving between pages, the launcher's tiles)
· Pieces: [design-system.md](design-system.md)

The frame around every game page: a page title and location banner, a one-row footer with the launcher button in
the middle, and the launcher: a grid of every place in the game, so anywhere is two taps away.
Easy to play one-handed: open the launcher, tap a place, act.

## Pages

- **SHELL-1** Every page is in `PAGES` (`menus.ts`) with its name, icon and parent (deep pages
  only). A page is app state, not an address: reopening the app starts at the empty launcher
  (SHELL-15).
- **SHELL-6** Pages the launcher opens have no Back: the launcher is how you leave them. Deep pages
  have Back, which goes to their fixed parent: a plot to Plots, a barn to Barns, a coop to Coops,
  Slots and Blackjack to Lola, an admin's player and Recent changes to Admin, Info to Settings.
  *Why a fixed parent, not history:* Back is always predictable.

## Top bar

- **SHELL-2** At the top of each game page's scrollable content, one row at least 44 points tall
  shows "‹ Back" on the left (read as "Back to {parent}") on deep pages only; the page's name is
  centred, in the rounded font, on one line cut off with "…". Nothing is on the right. There is no
  per-page help. The title scrolls with its page.
- **SHELL-16** Every game page is presented as a place. Directly below its title it shows a static,
  120-point-tall, full-width, rounded location banner. Scene art fills the banner; until a place has
  scene art, its existing pixel picture is centred on the same surface. The banner identifies the
  current location and scrolls with the title and content. It contains no controls or animation.
  It never shows another page's picture: until its own is ready, it is the plain peach surface.
  Ponds, tunnels and woodlands have no banner: their activity stage is in its place (ACT-1).

## Footer

- **SHELL-4** One row, at least 44 points tall, above the home indicator, on every game page. The
  launcher button is in the middle; on its left "Lv N", energy ("86/100") and health ("10/10"); on
  its right Peachies (once known) and the short date ("Spring 11", read aloud as the full date). In a
  battle only the stats show, with no launcher button. Stats are numbers, not bars.
  *Why "Spring 11":* a three-letter month read oddly ("Fal").
  *Why the middle:* it's where the thumb rests, one-handed.
- **SHELL-13** (device) The footer is cream through the home-indicator inset; below the web view
  the terracotta strip shows (FE-9).

## The launcher

- **SHELL-14** The footer's middle button, with the Crossroads picture (`menu-crossroads`), opens
  the launcher: a full-screen overlay above the footer, read as "Places". The button reads "Open
  places" / "Close places"; tapping it again closes the launcher, as does Escape. The page behind
  keeps its state. Tapping a tile goes there and closes the launcher. Tiles are 3 per row: the
  picture over the name. Town tiles add a little text under it (TOWN-1) and are read as "Nailed It,
  Carpenter". Tiles in a row are the same height. Five sections with headings, in this order:
  - **Activities:** Go fishing, Go mining, Go foraging (each opens this season's place);
  - **Your farm:** Farm, Plots, Barns, Coops, Kennels (the Dogs page), Workbench (CRAFTUI-1), Kitchen (CRAFTUI-6),
    Smelters (SMELTUI-1), Creamery (CREAMUI-1), Sleep (its own page, SLEEPUI-1), Mail,
    Calendar (CAL-1). Barns to Creamery each show only once built (SHELL-17);
  - **Town:** the places in the town's order (TOWN-1), then the News Board;
  - **You:** Profile, Relationships (NEWS-7), Settings, Bag, Share (ACCOUNT-15; it opens no page),
    Welcome;
  - **Miscellaneous:** Dice, Life Counter (MISC-1), then Admin for admins only (ADMIN-2).
  Town tiles show each place's storefront (`shop-<person>`). The others reuse a picture: this season's place for the activities, the farm's own
  picture for Farm, the soil for Plots, the
  peach app icon for Welcome. It stays drawn while closed (hidden and out of reach) so its
  pictures are ready. Tiles show no badges or counts.
- **SHELL-17** Barns, Coops, Kennels, Workbench, Kitchen, Smelters and Creamery each have a tile once the player has at least
  one, empty or not, and as soon as Walter has built it, with no restart (`built.ts`). Before the game knows, there's
  no tile; if it can't find out, the tile shows, so nobody loses the way to their own barn, and a page with
  nothing on it says so ("No barns yet.").
  *Why nothing in the launcher says what's missing:* players find out from Walter at Nailed It, who lists
  everything he builds (the user's choice, 2026-12-22).
- **SHELL-15** The empty launcher (`empty-launcher` in `PAGES`) is where the game opens. Its title
  and its tile read "Welcome"; it says "Welcome" and has an arrow pointing down at the launcher
  button. It has no Back.
  *Why not "welcome" in code:* the signed-out screen is already "the welcome" (ONBOARD-1).
- **SHELL-8** If the server says the database is down, the empty launcher shows "The farm is
  closed. Try again soon." under its title, and no arrow.

## Moving around

- **SHELL-9** Deeper pages slide in, Back slides out (DS-7); jumps from the launcher crossfade. The
  page's name changes at once. Each page keeps its scroll position.
- **SHELL-10** No pop-in: the game reads the backpack, the plots and their fields, the barns, the
  coops, the dogs, the mailbox and the News Board when it starts (the farm's again each new day), so pages open
  complete and refresh in place (DS-15).
  *Why:* pages that read their own data on opening grew rows and filled in after a moment. When a
  new page needs data, read it at game start.
- **SHELL-11** (device) The footer and launcher remain fixed. The title, location banner and page
  content share one scroll area and may scroll when they do not fit above the footer.

## Before the game

- **SHELL-12** Sign-in, character and farm setup and the offline screen have a plain bar with
  "Peachy Acres" and no pictures (the welcome has none, ONBOARD), no footer and no launcher.

(SHELL-3, SHELL-5 and SHELL-7 are retired: ⓘ, the ☰ menu and the Crossroads.)

## Ideas / not now

- A bottom tab bar: rejected by the user (2026-12-19). The launcher is one button, not tabs.
- Badges on launcher tiles and a dot on the launcher button for crops ready and new letters: not
  now (the user, 2026-12-21).
- Per-page help (ⓘ), and the explanations only it gave: dropped (the user, 2026-12-21).
- New art for the launcher button and the Welcome tile: later (the user, 2026-12-21).
