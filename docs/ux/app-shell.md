# App shell

Rule prefix: `SHELL` · Code: `frontend/src/components/AppShell.tsx` (top bar, footer, launcher),
`src/menus.ts` (pages, names, parents), `src/App.tsx` (moving between pages, the launcher's tiles)
· Pieces: [design-system.md](design-system.md)

The frame around every game page: a page title and location banner, a one-row footer with the launcher button in
the middle, and the launcher (The Crossroads): a grid of every place in the game, so anywhere is two taps away.
Easy to play one-handed: open the launcher, tap a place, act.

## Pages

- **SHELL-1** Every page is in `PAGES` (`menus.ts`) with its name, icon and parent (deep pages
  only). A page is app state, not an address: reopening the app starts at Todos
  (SHELL-15).
- **SHELL-6** Pages the launcher opens have no Back: the launcher is how you leave them. Deep pages
  have Back, which goes to their fixed parent: a plot to Plots, a barn to Barns, a coop to Coops,
  Slots and Blackjack to Lola, an admin's player and Recent changes to Admin, Who's playing? to Settings. Only the library's pages go back the way they were opened (LIBUI-5).
  *Why a fixed parent, not history:* Back is always predictable.

## Top bar

- **SHELL-2** Every game page's name is one row at least 44 points tall in its scrollable content, under its picture (SHELL-16):
  "‹ Back" on the left (read as "Back to {parent}") on deep pages only; the name centred, in the rounded font, on one line
  cut off with "…". On the right, the Library button (LIBUI-7), with the Math button before it on some pages (MATH-1).
- **SHELL-16** Every game page is presented as a place, with a picture at the very top of the page, across its full width. The
  whole banner shows, in its own 3:1 shape, starting right below the status bar and the Dynamic Island
  (`env(safe-area-inset-top)`), so they never cover a face at any phone's width; behind them is a soft mirrored copy of the
  picture's top edge, which the picture melts into (`Hero.tsx`). Over that, a fixed dark fade (`.status-scrim`), the same for every
  banner and only as tall as the status bar, keeps the white clock at least 4.5 to 1 over any picture. As the page scrolls, the solid
  terracotta strip fades in over it, solid by the time the picture has gone.
  In beta, avatars stand in some of them (AVATAR-23, AVATAR-24). Solitaire alone has no picture (SOLI-2).
  A page with no scene of its own (Settings, Admin) keeps the solid strip, then its name, then its pixel picture on a
  120-point card. The picture has no controls or animation, and is never another page's: until its own is ready, it's the plain
  peach surface.
  Pulled down at its top, a page shows terracotta above the picture. *How:* it's behind the page, because iOS draws nothing
  placed above a scroller's start (seen on the user's phone).
  *Why not the picture up to the edge:* the island covered the farmers' faces (the user's choice, 2026-12-23).
  *Why the fade is fixed:* the banners are bright at the top, each differently.
- **SHELL-21** On the Aquarium and Bonfire pages, the cream page curves up over the foot of its picture, with rounded corners.
  *Why only there:* the user is trying it before it goes on every page with a picture (2026-12-23).
- **SHELL-22** The Aquarium, Bonfire and Solitaire (SOLI-3) pages fill the screen and stay still: they don't scroll or bounce, and the tank or the fire takes the room left above
  the bar, on any phone. Only a window too short for a small one scrolls.
  *Why only there:* the other pages have lists longer than a screen (the user's choice, 2026-12-23).
- **SHELL-20** Once a page's name has scrolled away, a small one shows under the status bar, with Back on deep pages, and
  goes when the name is back.

## Footer

- **SHELL-4** A floating rounded bar, cream with a soft shadow and no edge, above the home indicator, on every
  game page. The launcher button is in the middle, taller than the bar and standing up out of it, with two equal spots on each side,
  each centered: a small picture and a bold number over a small line. On its left energy ("1.1k") and health ("26"), each over a thin bar
  that shows how full it is; VoiceOver reads the maximum too. On its right Peachies (once known) over "Lv N", and the short date
  ("Spring 11") over "Year 1", read aloud as the full date. Closed, the button shows the tile picture of the page the player is on
  (its parent's when it has no tile, Delving's in a battle, Mining's with a boss) and a small arrow up. A battle has the button too (COMBAT-6). To fit: energy is short
  from 1,000 ("1.1k", and exact below, "940"); Peachies have a comma ("5,298") and from 10,000 are short, never rounded up ("12.3k", read aloud in full).
  *Why bars, not percentages:* the number says how many goes are left (the user's choice, 2026-12-24).
  *Why "Spring 11":* a three-letter month read oddly ("Fal").
  *Why the middle:* it's where the thumb rests, one-handed.
- **SHELL-13** The page, and the launcher, run on behind the bar, down to the bottom of the screen (FE-21). The end of each
  has room to scroll clear of it: the bar, the button standing up out of it, and about 20 points more. Solitaire, Hay There and battles
  stop above the bar instead.
  *Why:* those are played with taps and drags low on the screen.

## The launcher

- **SHELL-14** The footer's middle button, (closed: SHELL-4), opens the
  launcher: **The Crossroads** (`FarmMenu.tsx`), a sheet that slides up over the page, which is dimmed behind it. The
  button reads "Open The Crossroads" / "Close The Crossroads" and shows the user's four-tile picture (`FARM_MENU_PICTURE`) and a small arrow down while it's open. It closes on a tap of the
  button or the dimmed page, a drag down on its top, or Escape. The page behind keeps its state. Tapping a tile goes there
  and closes the menu. Tiles are 4 per row: the picture over the name, with no card behind them. Town tiles show what the
  place is (“Carpenter”, TOWN-1), on up to two lines, and are read as "Nailed It, Carpenter". Each heading has a line after it. After Recent
  (SHELL-18), five sections with headings, in this order:
  - **You:** Todos (TODO), Bag, Fishe-dex (DEX-1), Profile, Relationships (NEWS-7);
  - **Activities:** Fishing, Mining, Foraging, Delving (each opens its place; Delving only with Beta features on, MISC-18);
  - **Your farm:** Farm, Plots, Barns, Coops, Kennels (the Dogs page), Workbench (CRAFTUI-1), Kitchen (CRAFTUI-6),
    Smelters (SMELTUI-1), Creamery (CREAMUI-1), Alchemy (ALCHUI-1), Magic Table (MAGICUI-1), Aquarium (AQUAUI-1), Bonfire (FIREUI-1), Sleep (its own page, SLEEPUI-1), Mail,
    Calendar (CAL-1). Barns to Bonfire each show only once built (SHELL-17);
  - **Town:** the places in the town's order (TOWN-1), then the News Board;
  - **Miscellaneous:** Dice, Life Counter (MISC-1), Solitaire (SOLI-1), Settings, Updater (MISC-5), Share (ACCOUNT-15; it opens no page), then Admin for
    admins only (ADMIN-2).
  Town tiles show each place's storefront (`shop-<person>`). The others reuse a picture: the place for the activities, the farm's own
  picture for Farm, the soil for Plots. It stays drawn while closed (hidden and out of reach) so its
  pictures are ready. Tiles show no badges or counts.
- **SHELL-17** Barns, Coops, Kennels, Workbench, Kitchen, Smelters, Creamery, Alchemy, Magic Table, Aquarium and Bonfire each have a tile once the player has at least
  one, empty or not, and as soon as Walter has built it or Brewce has sold it, with no restart (`built.ts`). Before the game knows, there's
  no tile; if it can't find out, the tile shows, so nobody loses the way to their own barn, and a page with
  nothing on it says so ("No barns yet.").
  *Why nothing in the launcher says what's missing:* players find out from Walter at Nailed It, who lists
  everything he builds (the user's choice, 2026-12-22).
- **SHELL-18** Recent is the last four places opened, newest first, on soft peach cards at the top of the launcher. It's
  kept on the phone for each farmer (`recentPlaces.ts`), and isn't there until a place has been opened. A place whose tile
  isn't shown (SHELL-17) isn't in it. The game opening on Todos doesn't count as opening it, and Share isn't a place.
- **SHELL-19** The search button turns the menu's title into a box to type in. It finds the places whose name, section or
  little text (TOWN-1) has every word typed ("fish" finds Fishing and Off the Hook), and says "Nothing called that." when
  none does. Closing the menu clears it.
- **SHELL-15** Todos ([todos.md](todos.md)) is where the game opens. It has no Back.
  *In code* it's `empty-launcher` in `PAGES`.
- **SHELL-8** If the server says the database is down, Todos shows "The farm is
  closed. Try again soon." under its title, and no list.

## Moving around

- **SHELL-9** Deeper pages slide in, Back slides out (DS-7); jumps from the launcher crossfade. The
  page's name changes at once. Each page keeps its scroll position.
- **SHELL-10** No pop-in: the game reads the backpack, the plots and their fields, the barns, the
  coops, the dogs, the mailbox, the Fishe-dex, the News Board and the dungeon when it starts (the farm's again each new day), so pages open
  complete and refresh in place (DS-15).
  *Why:* pages that read their own data on opening grew rows and filled in after a moment. When a
  new page needs data, read it at game start.
- **SHELL-11** (device) The footer and launcher remain fixed. The title, location banner and page
  content share one scroll area and may scroll when they do not fit above the footer.

## Before the game

- **SHELL-12** Sign-in, character and farm setup and the offline screen have a plain bar with
  "Peachy Acres" and no pictures (the welcome has none, ONBOARD), no footer and no launcher.

(SHELL-3, SHELL-5 and SHELL-7 are retired: ⓘ, the ☰ menu and the old Crossroads page.)

## On an iPad or a computer

The game is made for phones. A wide screen only needs to look finished.

- **SHELL-23** On a screen at least 700 points wide and 601 high, a large pixel-art farm fills the window
  behind the game, slightly dimmed (`Backdrop.tsx`). The game stays a strip in the middle, at most 440 points wide and the window's
  full height (the user's choice, over a phone-shaped card). The picture fills the window without stretching, centered, so what
  doesn't fit is cut off evenly. It's decoration: it can't be tapped, doesn't move, and screen readers skip it.
- **SHELL-24** There is one picture for each season, and it follows the farmer's calendar: it changes when the
  new season begins. Before a farmer is known (signing in, choosing who's playing, no connection) it's the last season
  shown on that device, or Spring's the first time (`season.ts`). Until a picture has loaded, or if it can't, the plain color shows.
- **SHELL-25** A smaller screen, every phone included, never downloads these pictures, and they aren't fetched ahead for offline.

## Ideas / not now

- A bottom tab bar: rejected by the user (2026-12-19). The launcher is one button, not tabs.
- Badges on launcher tiles and a dot on the launcher button for crops ready and new letters: no (the user, 2026-12-21,
  and again 2026-12-23: Todos lists what needs doing).
- Per-page help (ⓘ), and the explanations only it gave: dropped (the user, 2026-12-21).
- Colours behind the Recent tiles, as in the user's mockup: one colour, since they'd mean nothing.
