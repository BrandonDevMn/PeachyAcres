# Decisions

Newest first. Format: what we chose, why, and what we rejected.

## 2026-12-19: Spec 057 admin player details

- User: show all the new player info, read-only; last played as a date and time in the phone's
  time zone; list last played first; a player's page in 5 tabs (Summary, Bag, Skills, Farm,
  Animals); Admin gets its own icon (their art).
- Claude's calls: no action history (nothing new stored); the details reuse the player's own
  views, read without side effects (withered crops aren't cleared by an admin looking).

## 2026-12-19: Spec 056 Cavaliers

- User: Walter builds dog beds, Daisy sells Cavaliers; adventures come back at once, cost 5
  energy, find on 50% (Ranching chance), a d3 of Oak Wood, Stone or Trout; 1 bed = 1 dog; bed 50
  Oak Wood + 50 Gold doubling, dog 200 Gold; Ranching XP; random names from their list, renamable.
  Claude pushed back that free finds would undercut gathering (hence the energy cost).
- Claude's calls: pick the coat at Daisy's; Send all as far as energy goes; the Dogs row picture
  follows the first dog's coat.

## 2026-12-19: Spec 055 Lola McLucky's casino

- User: a casino townsperson (Lola McLucky, their character and art) with Slots and Blackjack; a
  play costs 2 Gold and 5 energy, a win pays 150% of the bet (3); the bet is always 2; slots are 3
  reels, three of a kind wins about 50%; blackjack is classic Hit/Stand, dealer to 17, ties lose;
  no skill yet.
- Claude's calls: the server's d100 decides slots and the reels show it (a loss never shows three
  alike); reel pictures are existing items (no new art); cards are drawn by the app; reaching 21
  stands at once; one open hand per player that survives a reload.

## 2026-12-19: Spec 054 character level

- User: every 10 skill levels the character levels up: +1 max health, +10 max energy; counted
  from the sum of all skill levels (starts at 6); blessings work on the new maximum; only the
  maximum goes up (no refill); shown on the You card, in the footer, in the Admin list and as a
  toast; it happens by itself.
- Claude's calls: store the level and add the bonus into energy_max/health_max (one guarded write,
  so two actions at once level up once) instead of computing maximums from skills on every read;
  players owed several levels get them all on their next action.

## 2026-12-19: Spec 053 skills

- User: a skill per activity, level 1 for everyone (no head start), 49% + 1% per level, 1 XP per
  try (misses too), L × 10 XP per level, no cap, blessings add up; Farming XP from watering and an
  abundant harvest (d100 at the Farming chance, then a d3: 3 gives 2 crops, total); one Ranching
  skill for cows and chickens, 1 XP per animal; Combat XP for each Attack and Run, Run moved to a
  d100; show skills on the You page, on action screens and as a level-up toast.
- Claude's calls: a gather that starts a battle still gives its gather XP; total XP is stored and
  the level computed; the action screen line shows the skill chance without the blessing.

## 2026-12-19: Spec 052 UI rewrite (one bar, one list, Back always works)

- User: compared the game with Farm RPG (two recordings); too much scrolling, top bar too big,
  didn't like the bottom tab bar; likes opening a place and tapping Back. Said not to keep earlier
  decisions. Answered one at a time: stats in a footer with Home and Bag; ☰ menu from the left,
  only on the Crossroads (Back takes that spot elsewhere); skip one-choice levels (Go fishing,
  mining, The Woods open the season's place); the Crossroads lists places only (no Today panel);
  scene art as a short banner; keep the warm light colours.
- Claude's calls: Back goes to a fixed parent (not a history stack), so it's predictable; footer
  shows numbers without bars; the date reads "Spring 11" (a 3-letter month read oddly: "Fal");
  letters badge moved from the Farm tab to the Your farm row and the menu's Mailbox row; in a
  battle the footer keeps only the stats. Rejected: keeping a fifth "You" footer button.

## 2026-12-19: Spec 051 admin panel (and 050 coops, drafted)

- User: admins set on the server only (brandon04); Admin row at the bottom of the You page; see
  every player (names, pictures, stats, joined, last played) and their Bag; add/remove items;
  every change logged with a page; removals confirm. Coops: Walter builds them (own price count),
  Daisy sells chickens 100 Gold, eggs sell for 10, eggs use the Milk pail.
- Claude's calls (approved): items and medals by tier, 1 to 9,999, removal stops at 0; admin calls
  under /api/v1/admin, 403 for everyone else. Last played uses the sliding session's last use.

## 2026-12-19: Specs 048 livestock and 049 edit your farm

- User: Daisy McMoo (their character and art) sells cows 250 Gold, feed 1 Gold, a free milk pail,
  buys milk; 1 feed fills a barn's trough (1 energy) and feeds every cow there for the night;
  milking 1 energy, 50% if fed, 0% if not; Milk all per barn; random cow names, renamable, can
  repeat; move cows freely keeping their state; no selling cows yet. Edit the farm from the
  Farm page banner; Profile drops the farm name.
- Claude's calls (approved): milk sells for 20 Gold "for now"; feeding resolves at sleep; d100
  51+ like the gathers, no monsters while milking.

## 2026-12-19: Spec 045 Walter McHammer and barns

- User: a carpenter (Walter McHammer, the user's character and art) builds barns; 100 Oak Wood,
  100 Stone, 100 Gold, doubling, no limit; Barns menu like Plots, hidden until the first barn;
  4 stalls and a trough, empty for now; a confirm first.
- Claude's calls (approved): the build names the barn so a repeated tap can't build two; greyed
  with what's missing; stalls and trough get their own tables when animals are designed.

## 2026-12-19: Specs 046 town grid and 047 typed names

- User: Peachyville as a 2-column grid with picture, name and line. Typed names 3-20 letters,
  numbers, spaces, - and '; character and farm names both unique; keep the dice; block a short
  rude-word list. Claude's calls (approved): accented letters allowed, errors as you type, Profile
  renames the farm, "Don't use your real name." A taken name keeps what you typed instead of
  swapping in a suggestion.

## 2026-12-19: Spec 044 Plots

- User: a Plots menu on the farm; Plot 1 with the house, Plot 2 250 Gold, then double, no limit;
  bought in the Plots menu with a confirm; 10 slots each; Water all per plot; status per plot;
  the Crossroads adds up all plots; reuse the soil and sprout art.
- Claude's calls (approved): slots numbered across plots; buying names the plot so a repeated
  tap can't buy two. While building: `field_slots` only allows slots 1 to 10 and SQLite can't
  relax a CHECK without rebuilding the table, so plots 2+ got their own `plot_slots` table
  (additive) instead of reusing it. Rejected: rebuilding `field_slots` (breaks the two-step rule).

## 2026-12-19: Spec 043 Community Center and Mailbox

- User: one goal per week (wood, stone, trout), +50% per loop rounded up, loop = medal tier;
  missed goal = no medals and back to the start; going over the goal is allowed (changed mid-design
  from "the box closes"); ties to whoever got there first; top 3 + your place; medals are Bag
  items that can't be sold and stack by colour and tier; letters disappear once taken; the host
  is the user's Bonnie McTogether; weeks start Monday 00:00 UTC, the first one right away.
- Claude's calls (approved): settle a week on the first call after it ends (no timers); a week
  nobody played counts as missed; medals are an id pattern (`gold-medal-N`) because tiers have no
  top; the Mailbox count is read on the Crossroads and farm and fails quietly.

## 2026-12-19: Spec 042 monthly blessings

- User: plain names ("Blessing of April", not themed), no repeated effects, "10%" = +10 points,
  the server's UTC month, January/February raise the max (110/110) and the extra is cut when the
  month ends, the usual monster chance rises to 20% so September can halve it, November seeds
  start at 1 watered day, December left empty for animals, shown only on a News Board inside Town
  (not the top bar or the morning screen). Rejected: themed names, player time zone, 0% monsters.
- Claude's calls (approved): June's seasonal fish uses a d100 (58+, 43%) since a d6 can't;
  the month-end cut happens on the next /me call (no timers); the real month passes into the
  game functions as a parameter (default December in tests that don't care).

## 2026-12-18: Specs 029 farming and 030 Petunia McSprout

- User: seasonal crops (Strawberries, Peaches, Pumpkins; none in Winturr), 10 watered days, 1
  plot of 10 slots, seeds 10 Gold from a new seller, crops sell for 40, water daily (1 energy per
  slot, a Watering can needed, free from Petunia only), unripe crops wither at season end.
  Petunia McSprout is the user's character.
- Claude's calls (approved): ripe the morning after the 10th watered day; no energy to plant or
  harvest; Water all waters as far as energy goes; planting late is allowed with a warning.
- Atomic actions without races: each field action is one D1 batch. Statements that must follow
  an earlier one check a random "mark" the earlier one wrote (plant_mark, water_mark), so a
  batch knows exactly which rows it changed. Priced purchases share the "has the Gold" check
  across their statements, like sales.
- New rule from the user: Claude never draws or generates images (how-we-work.md).

## 2026-12-18: Second art delivery; spec 028 built

- The artist sent all five sheets exactly on the template (4x pixel grid, 32 colours). Imported
  sheets 1-4 (72 icons). The user kept the painted 256 x 240 scenes over the new 128 x 120
  two-frame ones (sharper; no ripple).
- Spec 028 had waited for the art: the cast and swing now play the artist's four frames.

## 2026-12-18: First art from the user's artist

- Sheets 1 (places) and 2 (characters) came back in the template's grid and imported cleanly.
- Scenes came back as eight tall panels (one frame each), not the two-frame template. Imported
  with `import-scene-panels.py`: a 256 x 240 window per panel (ponds from 36% down, tunnels from
  28%), 64 colours, frame 2 = frame 1. Scenes moved from 128 x 120 to 256 x 240 to keep detail.

## 2026-12-18: Art kit for an outside artist

- The user will have another AI draw the art. Claude made `docs/art/brief.md` (style, rules, a
  line per picture) and five sheets (template on magenta + current art), from
  `frontend/scripts/art_sheets.py` / `make-art-sheets.py`. `import-art-sheet.py` slices a
  finished sheet back (any uniform size; magenta keyed out; empty squares skipped). Round trip
  tested with today's art.
- Spec 028 (animation frames separate from icons) waits for that art; no placeholder frames.

## 2026-12-18: Spec 027 tools in the shops

- User: Gill sells fishing poles, Rocky pickaxes; the starter is free if you have none, and you
  can't take a second. Better tools (less energy, better odds) later.
- A purchase is one `insert ... on conflict do nothing`, so parallel taps give one tool. `stock`
  is a new response field on GET /me/gill and /me/rocky.

## 2026-12-18: Specs 025 mining and 026 Rocky; no dice on screen

- User: mining copies fishing (10 energy, a tool, d100 51+ then d6; here 1-5 Stone, 6 the jewel);
  new characters get a Pickaxe, existing ones don't. Rocky: Stone 2, jewels 50.
- User: the dice tumbles made people dizzy. Now one rod cast or pickaxe swing (the tool's own
  item icon, rotated with CSS, about 1 s) and only the result; the roll numbers are hidden (user's
  choice). The server still rolls and sends `roll` and `d6` (compatibility).
- One screen for both activities (`ActivityScreen` + `activities.ts`), one for both merchants
  (`MerchantScreen` + `merchants.ts`), one server route for both merchants, and one atomic
  energy-and-item helper (`routes/energy-action.ts`) for fishing and mining.

## 2026-12-18: Spec 023 Gill McReel

- User: Trout 5 Gold, the four seasonal fish 20; Sell 1 / Sell all per fish, no confirm; a
  pixel portrait; greetings written from his bio (approved) and his catchphrase after a sale.
- Prices live only on the server (`backend/src/game/gill.ts`); the app reads them from
  `GET /api/v1/me/gill`. A sale is one D1 batch whose three statements share the "has at least N"
  check, so concurrent sales can't oversell (tested with five at once).
- People get their own icon kind: `person-<id>`.

## 2026-12-18: Spec 022 sleep

- User: sleep any time, as often as wanted (the cost is a day); a Sleep row, a confirm sheet,
  ~2 s starry night, then "Good morning!". One SQL update adds the day and refills both stats.
- The app works out "tomorrow" for the confirm text with `dateFromDayCount` (display only; the
  server's answer is what shows after waking).

## 2026-12-18: Spec 021 seasonal ponds

- User: delete the Trout pond; one pond per month, each with Trout and its own fish; d100 51+
  catches, then a shown d6 (1-4 Trout, 5-6 the pond's fish); only the current season's pond is
  listed.
- Backwards compatibility: old pages post `spotId: "trout-pond"`; the server treats it as this
  season's pond (user approved). The answer only gained `d6`.
- Pond names, lines and fish live in `backend/src/shared/ponds.ts` (shared); catch rules in
  `backend/src/game/fishing.ts`.

## 2026-12-18: Spec 020 fishing

- User's answers: can't fish under 10 energy; a Fishing pole is required (never used up); the two
  d10 dice are just for show, the real roll is one d100 from the server; catch and miss lines;
  Claude draws the art with light motion.
- The cast is atomic without a read-then-write race: the trout insert and the energy update both
  carry `energy >= 10` and run in one D1 batch, so both happen or neither, and parallel casts
  can't go below 0 (tested with five casts at once).
- 200 for a cast (an action, nothing created at an address). New 409 codes `no_fishing_pole`,
  `too_tired`.
- Scenes are a new picture kind (`/scenes/`), not 48 x 48 icons; same per-build cache and
  preload. Drawn nearly square (128 x 120) because the pond box on a phone is nearly square.

## 2026-12-18: New characters start with energy 100

- User's call: starting energy 100 (so max 100 too, since energy can't exceed its max). Health
  stays 10/10. Existing characters are NOT changed (user said so): they keep 10/10, which is
  also what the column defaults give. `STARTING_STATS` in `backend/src/game/stats.ts` is the
  only place the starting values live.

## 2026-12-18: Spec 019 calendar

- One number per player (`day_count`, days since starting); the date is worked out in
  `backend/src/game/calendar.ts`. Unrelated to real time (user confirmed). Day only, no clock.
- The date replaces the small "Peachy Acres" line on menu screens so the bar keeps its height.
- Month names are shown by the app from the `month` id; the server sends ids, not words.

## 2026-12-18: Spec 018 energy and health

- Show only for now; current and max stored for each (max may grow with levels). Columns on
  `characters` with DEFAULT 10, so old code and old rows keep working. `stats` is a new field on
  the character response (optional in the shared type so older pages still type-check).
- Icons are hand-drawn 48 x 48 pixel art in `frontend/art/pixel/` (bolt, heart).

## 2026-12-18: Specs 015 to 017 (user's answers, one question at a time)

- Tappable icons: white ring and shadow on both top-bar icons, plus a one-time "Tap to see your
  page" bubble. "Seen" lives in local storage (a screen preference, not game state). The bubble
  sits in the page flow under the icon so it never covers the first row.
- Share: "Come farm with me in Peachy Acres! 🍑" + the site link, the same for everyone (no
  referral codes, nothing about the player). Copy fallback where there's no share sheet.
- Farm row first on the Crossroads, "Your home and fields", the farm's own picture; the farm menu
  takes its title and icon from the farm (`farmMenu()`), loaded with the player at start.

## 2026-12-18: Spec 014 UX polish

- From the user's screen recordings: icons popped in (fetched per screen, never cached), loading text
  flashed between steps, screens jumped. Fixes: preload all icons at start; service worker keeps
  icons cache-first in a per-build cache (`peachy-icons-<commit>`, set by a Vite define because the
  service worker must not import shared modules); setup steps keep the current screen busy instead
  of a loading screen; inventory prefetched on your page; iOS-style CSS slides (push/pop by menu
  depth), sheets for pop-ups, press feedback, Reduce Motion fades.
- Launch: iOS launch pictures per iPhone size plus a matching full-screen loading screen that waits
  up to 1.5 s for icons (user asked for a professional loading page with the app icon).
- Edge-swipe-back: later, its own spec (user's choice).
- External links in the installed iPhone app open in iOS's Safari panel (✕ to return, compass for
  full Safari). Web apps can't change that; the user saw it on the device.

## 2026-12-18: Queue review answers

- Issue 001 closed: the peach strip looks right on the user's iPhone.
- Rate limits: yes, now (spec 013). Sign-in limited per IP address, counted by Cloudflare and never
  stored; signed-in requests per farm.
- Deployment safety nets (backups, cost alerts, staging): none for now (user's choice).
- First gameplay: "we'll get there"; don't start it until the user asks.

## 2026-12-18: Spec 012 pixel-art icons

- 48 x 48 palette PNGs (at most 32 colours), shown with `image-rendering: pixelated`, for every
  in-game icon including farms (user's choice). PNG over SVG (smaller and easier to edit for pixel art).
- Automatic conversion from the old art; hand-made art in `frontend/art/pixel/` wins. Crossroads and
  Peachyville marked for redrawing (Claude's call; the user said "whatever you think is best").
- Old image folders kept for one release so old cached pages keep working; delete them next.

## 2026-12-18: Spec 009 settings, build stamps instead of version numbers

- Settings (under Inventory on your page): Info (build stamps), Source code link, Delete my
  character. Profile split into its own spec (010) at the user's request.
- Version numbers retired (user's choice, option 2): Cloudflare's build writes time + commit into
  `backend/src/shared/build-info.ts` before building; page and server share it; shown only on the
  Info page, in the phone's timezone. Local builds show "Development build".
- Delete erases inventory, farm profile, character, sessions, passkeys and the farm in one D1 batch
  and clears the cookie. The passkey on the phone must be removed by the player.

## 2026-12-18: Spec 008 inventory

- Gold is an item like any other (user's choice over a separate money count).
- Your page has an Inventory row; the Inventory menu is a grid of tiles (user's choice).
- Starting items (10 Gold, 1 Fishing pole) only for new characters, written in the same D1 batch
  as the character. Existing characters start empty (user's choice).
- Placeholder schema from the deleted farming spec dropped (migration 0005), `crops.ts` deleted.
- Menu pages now come from `PAGES` in `frontend/src/menus.ts` (icon, pop-up text, parent for the
  back row). The Inventory's back row goes to your page, not the Crossroads.

## 2026-12-18: Back row and your-page icon (v0.13)

- The user asked for the back button to be the top row of the menu instead of in the header,
  arrow on the left. Read as: a row like the menu rows, "‹" left, Crossroads icon, "Crossroads",
  "Back to the main menu". Told the user this reading; easy to adjust.
- Your page's top-right icon is the user's waving-farmer art, not the character icon.

## 2026-12-18: Spec 007 Peachyville

- Menu items are rows (icon 56 pt, bold name, one line, ›), the pattern for all menus. The user
  chose rows over picture tiles and full-width cards.
- Pages are still app state in `App.tsx` (`crossroads | player | peachyville`). With a few more
  menus, move to a small menu registry or a router instead of growing the if/else.

## 2026-12-18: Spec 006 player page and menu info

- Top-left icon opens the player page ("Coming soon"); its bar is your icon, "‹ Crossroads" above
  your user name, your icon again on the right. Top-right icon opens an info pop-up (dialog;
  Got it / tap outside / Escape). Texts in `frontend/src/menus.ts`.
- Pages are app state, not URLs. A router can come when there are more menus.

## 2026-12-18: Spec 005 menus and the Crossroads

- Menu top bar: player icon left, menu name + version middle, menu icon right. Icons are pictures,
  not buttons, for now. Screens before the menu keep the plain "Peachy Acres" bar.
- The Crossroads is the main menu, empty with "Coming soon". Database-down shows the closed text.
- Changing name and pictures moved to a future profile spec (user's call), not the first menu.
- Height readout (spec 001 AC-15) removed for room; `viewport.ts` deleted (in git history).

## 2026-12-18: Spec 004 farm setup

- Farm picture is looks only (user's choice); 4 pictures from the user's sheet, more can be added.
- Farm names: one word + place word (60 x 8 = 480), not unique, reroll. User chose the shorter
  format over "Two words + place word".
- Stored in a separate `farm_profiles` table so `farms` keeps spec 002's columns.
- Backend test helpers (`signedInFarm`, `call`, `picks`) moved to `backend/tests/helpers/session.ts`.

## 2026-12-18: Spec 003 character creation

- Names are generated by the server (AdjectiveNoun + 1..999, 40 x 40 word lists) so the player
  never types anything personal. Reroll as often as wanted; suggestions are not reserved; a name
  lost to someone else returns 409 with a fresh suggestion.
- 21 icons cut from the user's sheet. Left out on purpose: the red-haired mermaid, the crowned
  blonde princess and the green-capped elf archer (too close to famous characters). User agreed.
- Changing name or icon later: wanted, deferred to the first menu spec.
- `createApp(now, randomInt)`: the random source is injected so tests pick names.
- Sign-in keeps two buttons: the user asked about one "Sign in" that detects a farm; browsers
  can't tell a site whether a passkey exists without a prompt (Chrome's Immediate UI mode
  exists, WebKit is against it), so the user kept two.

