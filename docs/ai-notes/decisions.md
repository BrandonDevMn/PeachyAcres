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

## 2026-12-18: Spec 024 player isolation

- The user asked whether players are kept apart. They are by design (the session decides the
  farm; no endpoint takes an id). Now proven by tests for all 14 /me routes, with a watchdog
  test comparing `app.routes` to the cases.
- Same-site check: changes whose Origin isn't the game's address get 403. A missing Origin is
  let through (browsers always send it on changes; scripts have no player's cookie).
- Farm names can repeat (spec 004), so the test only treats B's farm name as a secret when A's
  differs.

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

## 2026-12-18: Spec 013 rate limits built

- Cloudflare `ratelimits` bindings SIGN_IN_LIMIT, PLAYER_LIMIT, NAMES_LIMIT (namespace ids
  1301-1303). The limiters are an argument of `createApp` so tests use exact counters; miniflare's
  counters reset on wall-clock minutes and would make tests flaky.
- Keys are prefixed by limit name. The IP is only a limiter key, never stored (a test scans every
  table). A failing or missing limiter lets requests through.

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

## 2026-12-18: Spec 011 API rules

- Everything under `/api/v1`, player things under `/api/v1/me`, one error shape with stable codes,
  201/204, `no-store`, `X-Peachy-Build` header, 426 shows a reload screen (server doesn't send it yet).
- Switched at once (user's choice): old `/api/...` addresses now 404.
- Compatibility rules are in CLAUDE.md (additive within v1, two-step database changes).

## 2026-12-18: Peach strip, iOS fade stays, API next

- The strip iOS leaves under the web view is now peach in the installed app (html/body peach under
  `display-mode: standalone`, manifest `background_color` peach, which also colours the launch
  screen; user chose both). Spec 001 AC-17.
- The light fade behind the status bar is iOS 26's own; the user chose to leave it rather than try
  a solid status bar (that needs a reinstall and may not work).
- Next: an API rules spec (`/api/v1`, error codes, compatibility rules). The user chose to switch
  addresses at once, not keep the old ones alive. Then Profile (010), then the icon plan.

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

## 2026-12-18: No version in the menu bar (v0.10)

- The user asked to remove the version from the menu top bar and put "Peachy Acres" in small text
  above the menu name. The plain bar (sign-in, setup, offline) keeps the version. Menu-screen
  screenshots no longer show the build; if that is needed for debugging, ask the user where a
  small version could go (for example the bottom of the content).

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

## 2026-12-18: Spec 002 built

- Library: `@simplewebauthn/server` and `@simplewebauthn/browser` (v14). Discoverable passkeys,
  `none` attestation, user verification preferred. One passkey per farm.
- Answers to spec questions: stay on workers.dev for good, no recovery, fixed label
  "Peachy Acres farmer", 365-day session renewed on each visit, no sign out yet, desktop allowed.
- New table `farms` instead of reusing the placeholder `players` (has a required `name`).
- Challenges live in D1 (`auth_challenges`), deleted on use, 5 minutes. Sessions store only the
  SHA-256 of the token.
- `createApp(now)` in `backend/src/index.ts` takes the clock so tests control time.
- `requireSession` in `backend/src/auth/session.ts` guards future game routes (401 without a
  valid session).

## 2026-12-18: Sign-in is passkeys only (spec 002)

- Options discussed: passkeys, guest account on the device, Apple/Google sign-in, email links.
  The user wants no personal info, passwords or cards stored, simple setup, works almost
  anywhere. Claude suggested guest first plus passkey later; the user chose passkeys only.
  Email was ruled out (personal info); Apple/Google ruled out (cost, setup, redirects in an
  installed iPhone app).

## 2026-12-18: App icon is the user's pixel-art peach

- Source art is in `frontend/art/peach-icon-source.png`; `frontend/scripts/make-icons.py`
  (OpenCV) crops it to a full-bleed square and builds all four PNGs. The maskable icon shrinks
  the peach to 75% on a background taken from the art's left edge. The install page shows
  `/icon-512.png` with rounded corners (G-AC-11).

## 2026-12-18: Bottom menu removed for now

- The user chose to drop the bottom menu and move on instead of chasing the iOS bottom gap.
  Spec 001 AC-16. The gap issue stays open but parked. Menus come back with later specs.

## 2026-12-18: Mobile layout and PWA (spec 001)

- **Status bar:** `black-translucent` with a deep peach top bar (`#c4552f`) so the white status
  text is readable and the bar can extend under the Dynamic Island. If the on-device check
  shows a problem, this is the first thing to change.
- **Manifest file is `manifest.json`** (served as `application/json`), not `.webmanifest`,
  to be certain of the content type on Cloudflare. Verified locally.
- **Service worker strategy:** navigations are network first with the cached `/` shell as the
  offline fallback; `/assets/*` (hashed) are cache first; everything else network first;
  `/api/*` is never touched. Updates wait for the player to tap Reload (SKIP_WAITING message).
  The cache name is `peachy-shell-v1`; bump it only if the caching rules change.
- **Rotate overlay** uses `(orientation: landscape) and (pointer: coarse) and (max-height: 600px)`
  so desktop windows never see it.
- **Install hint** shows only on iOS, in a browser tab, and can be dismissed (remembered in
  localStorage).
- **Icon:** first a placeholder drawn in cairo; replaced by the user's art on 2026-12-18 (see above).
- **The bottom menu has one placeholder button, "Farm".** Real menus come from later specs.
- **Manifest `id` and `start_url` are both `/`.** Do not change them after players install:
  iOS treats a change as a different app.

## 2026-12-18: Automatic deploys from GitHub (Workers Builds)

- Chosen over manual `wrangler deploy` and over uploading through the connector, because it
  is a one-time setup and matches pushing to `main` after every change.
- Consequence: **a push to `main` is a release.** The build command runs build, typecheck,
  and coverage first, so a failing test blocks the deploy. Settings are in
  [docs/deployment.md](../deployment.md).
- The GitHub authorization step must be done by the user in the Cloudflare dashboard. Claude
  cannot do it. After that, Claude can check builds and settings through the Builds API.
- Migrations stay manual, on purpose.

## 2026-12-18: Deployment plan documented

- The plan is in [docs/deployment.md](../deployment.md). Only the target (one Worker, one D1
  database, GitHub `main`) is decided. The release steps are proposed, and six questions
  are open: manual vs automatic deploys, staging, custom domain, account owner, backups,
  cost alerts.
- `npm run deploy` does not apply migrations on purpose. Run `npm run db:migrate:remote`
  first when there are new migrations.

## 2026-12-18: Stack

- **One Cloudflare Worker serves everything.** The Worker handles `/api/*` and serves the built
  frontend (`frontend/dist`) as static assets. Chosen over multiple services for lowest cost
  and one deploy. Config: `backend/wrangler.jsonc`.
- **Browser only, no iOS app.** Players can still "Add to Home Screen" as a PWA. Native
  and Capacitor were considered and dropped.
- **TypeScript everywhere.** Frontend: React + Vite + Tailwind. Backend: Hono. Database: D1
  with Drizzle. Chosen so Claude can see and test the whole game in one language.
- **Repo layout:** `docs/` (with `specs/` and `ai-notes/`), `frontend/`, `backend/`. Tests
  live in `frontend/tests` and `backend/tests`, mirroring `src`.
- **Time is computed, not ticked.** Store timestamps like `planted_at` and compute state on
  request. "Now" is always passed in so tests control time.
- **Server is authoritative.** The browser displays state and sends actions only.
- **Vitest 5 in both packages**, with `@cloudflare/vitest-plugin` for the backend so tests
  run in the Workers runtime against a real local D1.

- **PWA-only gate (2026-12-18).** Phones not running the game as an installed app see an
  "install to play" page with steps (iPhone or Android) and nothing else. Phone = touch screen
  with a short side of 600 points or less. Desktops are not gated. Only localhost skips the
  gate; the live site has no bypass. The gate replaced the dismissible install hint. The game
  component only mounts when not gated, so a gated phone makes no API requests. The service
  worker still registers, so Android can install. Spec: 001, "PWA-only gate".
- **Page lock (2026-12-18).** `html` and `body` are locked (`overflow: hidden`, body
  `position: fixed`) so only the content area scrolls. See bugs.md.
- **Version number (2026-12-18).** The top bar shows "v0.01" next to the title so every
  screenshot says which build the phone runs. It lives in `frontend/src/version.ts` and is
  changed by hand. Added after we could not tell whether the phone had the newest deploy.

- **UX modernization, phase 1 (2026-12-19, spec 031).** The user brought a UX/UI handoff and
  approved phase 1, pushed live as usual. The bottom tab bar is back (it was removed in v0.04):
  Explore, Farm, Bag, You. The palette's old token names were kept with new values so every
  screen changed at once. The status bar area is a terracotta strip because the installed app's
  status bar text is always white; the iOS bottom strip is now the tab bar's cream. The HUD and
  Crossroads read the field and backpack on their own and never go offline if that fails.

- **Season names vs ids (2026-12-18, spec 036).** The user renamed the seasons to Spring, Summer,
  Fall, Winter. The month ids stay `sprong`, `soomer`, `fumble`, `winturr` because they are API
  values (spec 011: never change a field's values in v1) and icon file names. Only shown names
  changed, from one shared list.
- **Mining's d10 (2026-12-18, spec 025).** The user made jewels rarer: a d10 instead of a d6
  after a find, 10 for the jewel. The swing answer gained `d10`; `d6` stays and is always null so
  old pages and the shape test keep working.

- **Battle dice are a separate stream (2026-12-18, spec 039).** Adding a d20 to every gather
  would have shifted the fixed dice in every existing gather test. `createApp(now, randomInt,
  limiters, battleInt)`: production passes real randomness to both; tests that leave battleInt
  out get a d20 of 20 (never a battle).
- **Migration 0009 went live before the code** (spec 011 rule 4), and the server code waited
  for the battle screen: a live battle with no screen to finish it would have blocked gathering.
