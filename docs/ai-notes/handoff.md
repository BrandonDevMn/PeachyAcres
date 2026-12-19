# Handoff: where the project stands

Last updated: 2026-12-19, end of the session. Update this file at the end of every session.

## Live state

- Live site: https://peachyacres.2cgyzybd7r.workers.dev (one Cloudflare Worker serves the API
  and the built frontend). Every push to `main` builds, tests and deploys it.
- **Spec 031 phase 1 is built (2026-12-19)**, from the user's UX/UI handoff (kept in
  `docs/ux-handoff/`): new palette (vanilla, cream cards, terracotta, espresso, orchard green), a
  light HUD (place, ⓘ, Gold, "Sprong · Day 1 · Year 1", energy and health), a bottom tab bar
  (Explore, Farm, Bag, You; each tab keeps its page and scroll), back buttons in the HUD, and a
  Crossroads with the wordmark, four tiles and "Today on the farm" from the field and backpack.
  The hint (015) is gone; the farm, Bag and your page are tab roots. Phases 2 to 4 (farming
  sheets, fishing/mining feedback, merchants/bag/profile, onboarding/sleep summary/accessibility)
  each need their own spec, approved first.
- **Spec 032 (UX phase 2) is built (2026-12-18):** pond and tunnel with the cast/swing on the
  scene, a latest-find card ("Seasonal find!" for the place's own fish or jewel), tool and bag
  lines, "{n} casts left today", help buttons when out of energy or without a tool; the farm
  with a tinted banner, slot badges (drop, check, star, frost), a sheet per slot, Water all with
  a count and Sleep under the field; "+1 Trout" toasts.
- **Spec 033 (UX phase 3) is built (2026-12-18):** shops lead with the portrait, Buy and Sell
  sections with − / + and a total, "+15 Gold" toasts (Gold only in the HUD now); the Bag has
  category chips, no Gold tile, and an item sheet (where it comes from, who pays what, a button
  to that shop); your page has a character card; Settings has About and Account.
- **Spec 034 (UX phase 4) is built (2026-12-18), so the whole UX handoff is done:** a welcome
  with the wordmark, "Step 1 of 2" setup with the chosen picture big and a check, a button that
  stays on screen; the sleep sheet warns about unwatered crops and, on day 30, withering; a tap
  ends the night once the server answers; the morning announces a new season or year, the open
  pond and tunnel and the crop; keyboard focus outlines. Left out on purpose: text size following
  the iPhone setting (user said no), pinch zoom (spec 001 keeps it off), an end-of-day summary of
  catches (the server keeps no daily totals; needs its own spec), and the handoff's "future
  ideas" (collection book, request board and so on; new mechanics, each its own spec).
- **Spec 035 (fixes from the user's first recording, 2026-12-18):** toasts at the top under the
  HUD, watering greys out at 0 energy, the field and shops remember their last rows (no flash),
  one date style, no double title on the welcome, the last find stays dimmed while casting, and
  the strip under the tab bar is terracotta like the top.
- **Seasons are Spring, Summer, Fall, Winter (spec 036, 2026-12-18).** Only the names changed;
  the ids `sprong`, `soomer`, `fumble`, `winturr` stay in the API, database and icon file names
  (spec 011). Names live in `backend/src/shared/months.ts` for both sides.
- **Mining rolls a d10 on a find (spec 025 change, 2026-12-18):** 10 is the jewel, so 1 in 20
  swings (was 1 in 12). The swing answer adds `d10`; `d6` stays, always null, for old pages.
  Fishing is unchanged (d6, 5 or 6 for the pond's fish).
- **Foraging and Timber McStump (specs 037, 038, built 2026-12-18)** from the user's foraging
  handoff (`docs/ux-handoff/foraging/`): The Woods on the Crossroads (Your farm is now a wide
  tile on top), four seasonal woodlands (Blossomwood Grove, Sizzleleaf Forest, Tumbletwig Woods,
  Shiverpine Forest), a copy of mining (10 energy, d100 51+, d10 1-9 Oak Wood / 10 the
  discovery), Axe as a free starter from Timber (not given to new characters), Timber pays 2 for
  wood and 50 for discoveries. Art imported with `frontend/scripts/import-panel-art.py`.
- **Battles and Marnie McKeepsake (specs 039, 040, built 2026-12-18):** every allowed gather rolls a
  d20; a 1 starts a battle instead of a find (Rattlebones in tunnels, Pond Serpent at ponds,
  Sasquatch in woods). Enemy 6 HP; Attack d4+1; enemy hits back d2; Run escapes on d20 11+;
  no usable items yet; a win drops a Bone / Serpent Scale / Tuft of Fur, which Marnie buys for
  15; losing leaves 1 health and 0 energy. Battles live in the `battles` table (migration 0009,
  applied live); one active per farm; gathers and sleep answer `in_battle` meanwhile; turns are
  idempotent by request id. Battle dice are createApp's 4th argument.
- **Spec 041 (built 2026-12-18):** a Sword (free from Marnie) is needed to Attack; without one
  only Run works. New characters start with nothing (no Gold, no tools); all five tools are free
  starters (pole Gill, pickaxe Rocky, can Petunia, axe Timber, sword Marnie). Existing characters
  kept what they had.
- **Spec 042 (built 2026-12-19):** monthly blessings, by the real month in UTC. Jan +10% energy max,
  Feb +10% health max (cut at month's end), Mar/Apr/May fishing/foraging/mining find on 41+, Jun
  seasonal fish (d100 58+), Jul jewel / Aug discovery on d10 9-10, Sep monsters 1-2, Oct 1-6
  (usual is now 1-4 on the d20, 20%), Nov seeds start with 1 watered day, Dec none (kept for
  animals). Shown on the News Board inside Town (GET /api/v1/blessing). Test NOW is now December.
- **Spec 043 (built 2026-12-19):** Community Center (Bonnie McTogether in Peachyville) and a
  Mailbox on the farm. One goal per week (Mon 00:00 UTC): Oak Wood, Stone, Trout, 20 each, then
  +50% rounded up per loop; loop = medal tier. Over the goal is fine; missed = no medals and a
  restart. Top 3 get medal letters; Take moves the medal (`gold-medal-N`) to the Bag. Weeks settle
  on the first call after Monday (no timers). Migration 0010 applied live first.
- **Bug fixed 2026-12-19:** selling exactly half a stack lost the rest (see bugs.md).
- **Spec 044 (built 2026-12-19):** Plots. Farm page = banner + Plots, Sleep, Mailbox. Plot 1 free,
  Plot 2 250 Gold, then doubling, no limit; bought in the Plots menu with a confirm. Plot 1 stays
  in field_slots; plots 2+ in plot_slots (slots 11+). Field routes take an optional `plot`; the
  Crossroads and sleep warnings use GET /me/plots. Migration 0011 applied live first.
- **Spec 046 (built 2026-12-19):** Peachyville is a 2-column grid (TownGrid.tsx).
- **Spec 047 (built 2026-12-19):** typed names (shared/names.ts): 3-20 letters/numbers/spaces/-/',
  unique for characters and farms (farm_profiles.name_key, migration 0012 live), a short rude-word
  list, NameField with a dice; Profile renames the farm (PATCH /me/farm).
- **Spec 045 (built 2026-12-19):** Walter McHammer (carpenter, town tile after Bonnie) builds barns:
  100 Oak Wood + 100 Stone + 100 Gold, doubling, no limit, with a confirm. characters.barns
  (migration 0013 live). Farm shows a Barns row after Plots once you own one; a barn has 4 empty
  stalls and an empty trough.
- **Spec 048 (built 2026-12-19):** Daisy McMoo (town tile after Walter): free Milk pail, feed 1
  Gold, buys milk 20 (Claude's pick), cows 250 Gold into the first open stall. Fill a barn's trough
  (1 feed, 1 energy); sleeping feeds that barn's cows and empties it; milking (1 energy, pail,
  once a day) gives milk on d100 51+ if fed. Rename and move cows. Migration 0014 live.
- **Spec 049 (built 2026-12-19):** edit the farm's name and picture from the Farm banner (pencil);
  Profile no longer has the farm name.
- **Spec 051 (built 2026-12-19):** admin panel (You page, admins only): every player, their Bag,
  add/remove items (removals confirm), a log. Admins live in the `admins` table, set on the server
  only (brandon04 via migration 0015, live). Routes under /api/v1/admin.
- **Spec 050 (built 2026-12-19):** chicken coops, the barn pattern: Walter builds coops (own count),
  Daisy sells chickens 100 Gold, eggs sell 10, eggs use the Milk pail. Barns and coops share one
  code path described by BARN/COOP (backend) and BARNS/COOPS (frontend). Migration 0016 live.
- **No more version numbers** (spec 009): builds are identified by an automatic stamp (build time
  + short commit) on Settings > Info. Latest work: Settings (Info, Source code link, Delete my
  character). API moved to /api/v1 with error codes and compatibility rules (spec 011, see
  CLAUDE.md). Profile (010) is built: your page lists Inventory, Profile, Settings.
  Spec 012 pixel-art icons is built: 33 icons, 48 x 48, in `frontend/public/icons`, listed in
  `frontend/src/icons.ts`. The old image folders and cutting scripts are deleted (follow-up release). Crossroads and Peachyville are marked for redrawing; the user can send 48 x 48
  art for any icon (drop it in `frontend/art/pixel/<id>.png`, rerun the script).
  Spec 014 UX polish is built (preloaded and cached icons, no loading flashes, iOS slides, sheets,
  press feedback, Reduce Motion, launch pictures and a full-screen loading screen).
  Spec 013 rate limits is built (429 `rate_limited` with `Retry-After: 60`; the app shows "Slow
  down a little." with Try again).
  Specs 015 to 017 are built: ringed top-bar icons with a one-time "Tap to see your page" hint;
  a "Share Peachy Acres" button at the bottom of your page; "Go to {farm name}" as the first
  Crossroads row, opening a "Coming soon" farm menu.
  Spec 018 is built: energy (blue bolt) and health (green heart) bars (new characters: energy 100/100,
  health 10/10; characters made earlier keep 10/10), under the title on
  every menu; stored on `characters` (migration 0006, applied live). Nothing spends them yet.
  Spec 019 is built: each player's own calendar (Sprong, Soomer, Fumble, Winturr; 30 days; day
  count on `characters`, migration 0007 applied live), shown as "{month icon} Sprong 01, Year 01"
  above the menu name. Nothing moves time yet; resting will (ask the user, its own spec).
  Specs 029 and 030 are built: a 10-slot field on the farm page (seasonal crops, 10 watered days,
  1 energy per watering with a watering can, unripe crops wither at season end) and Petunia
  McSprout (free can, this season's seeds at 10 Gold, buys crops for 40). Migration 0008 live.
  Spec 027 is built: Gill and Rocky hand out a free starter Fishing pole / Pickaxe to players
  who have none ("For sale"). Better tools (less energy, better odds) are for later.
  Specs 025 and 026 are built: Go mining (this season's tunnel, 10 energy and a Pickaxe, d100 51+
  then d6: 1-5 Stone, 6 the jewel) and Rocky McPebble (Stone 2, jewels 50). The dice are gone from
  the screen (they made players dizzy): one rod cast or pickaxe swing, then just the result.
  Spec 024 is built: tests prove player A can't read or change player B on every /me endpoint
  (a watchdog test fails if a new one has no case), and changes from other websites get 403.
  Spec 023 is built: Gill McReel in Peachyville buys fish (Trout 5 Gold, seasonal fish 20) with
  Sell 1 / Sell all.
  Spec 022 is built: Sleep on the farm page (confirm, ~2 s night, "Good morning!"); a day passes
  and energy and health fill up. It is the first thing that moves time.
  Spec 021 replaced the Trout pond with four seasonal ponds (only the current month's is listed;
  51+ on the d100 catches, then a d6: 1-4 Trout, 5-6 the pond's own fish). Spec 020 was the first
  gameplay: Crossroads > Go fishing > Trout pond. A cast costs 10
  energy, the server rolls 1-100, 51+ adds a Trout. Needs a Fishing pole and 10 energy (the
  user's test character has neither enough energy for more than one cast nor a pole).
  Farming and the shop wait until the user is ready. The farm menu is where it
  will start.
  Older history: v0.14 inventory (spec 008: 10 Gold and a Fishing pole at character creation;
  the user's test farm has an empty backpack); v0.13 back row and "Peachy Acres" above every menu
  title; v0.12 Peachyville; v0.11 player page and menu pop-ups; v0.09 Crossroads, after setup
  (004), character (003) and passkey sign-in (002); v0.05 the pixel peach app icon; v0.04 removed
  the bottom menu. Issue 001 (iOS bottom gap) is closed: the strip is peach.
- Repo: GitHub `BrandonDevMn/PeachyAcres`, branch `main`. Tests: 749 frontend and 593 backend;
  coverage 98.5% frontend, 99.4% backend (thresholds 90%, 100% for `src/game`). Typecheck and build are clean.
- The game has no gameplay yet. After sign-in, character and farm setup players land on the
  Crossroads (menu top bar: their icon left, small "Peachy Acres" above the menu name, menu icon
  right), which
  says "Coming soon". Only spec 001 (mobile layout, PWA, install gate) exists, and it is built.

## Do first

0. Ask the user how specs 031 to 034 look on the iPhone: the tab bar against the bottom strip
   (now cream), the terracotta strip under the status bar, the farm sheets, shops, Bag and the
   morning after a season change.
1. Ask the user for a new screen recording of the installed app (spec 014 AC-9): cold start
   (launch picture, then the loading screen), slides between menus, pop-up sheets, pictures
   present at once. The new launch picture may need the app deleted and added again.
2. Ask the user to try the hint, Share (sheet and a friend opening the link) and the farm row on the
   iPhone (specs 015 to 017).
3. Still waiting on device checks for specs 002 to 012 (passkey sign-in on a fresh install and
   on a desktop, character and farm setup, menus, settings, profile, pixel icons).
4. Art from the user's artist is in (2026-12-18): every icon (places, characters, items,
   interface, people) and the eight animation frames (spec 028 built: a farmer casting and
   swinging, 4 frames of 250 ms). Scenes are the painted first-delivery ones (user's choice).
   More art comes back through `docs/art/brief.md`, the sheets and the two importers.
5. Also waiting on the user: 48 x 48 art for Crossroads and Peachyville, the edge-swipe-back spec,
   three more character icons, and when to start gameplay.

## Built and working (confirmed on the user's iPhone)

- Install gate: phones that are not running the installed app see "Peachy Acres plays as an
  app" with iPhone or Android steps. Desktops and localhost are not gated.
- No bouncing: `html` and `body` are locked, only the content area scrolls (AC-11).
- Builds are identified by the stamp on Settings > Info (spec 009); `version.ts` is gone.
- Offline screen, rotate-your-phone screen, update prompt, service worker, icons, manifest.

## Not decided yet (ask the user, do not invent)

- The next real feature. The plan was a farming spec, starting with how many plots and how
  planting works. The user writes game rules together with Claude, one question at a time.
- Open deployment questions in `docs/deployment.md` (staging, custom domain, backups, cost
  alerts, migrations).
- The AC-9 on-device checklist in spec 001: the landscape, offline and update-prompt checks
  have not been re-run after the recent changes.

## Things to know

- The user is not watching the sandbox; they test on the iPhone and send screenshots. They
  expect Claude to commit and push to `main` after each requested change.
- Specs are Draft until the user says they approve. No code before approval.
- `.npmrc` is a leftover local file that the sandbox would not let Claude delete. It is in
  `.gitignore`; the user can delete it by hand.
