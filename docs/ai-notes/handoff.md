# Handoff: where the project stands

Last updated: 2026-12-18, end of the session. Update this file at the end of every session.

## Live state

- Live site: https://peachyacres.2cgyzybd7r.workers.dev (one Cloudflare Worker serves the API
  and the built frontend). Every push to `main` builds, tests and deploys it.
- **No more version numbers** (spec 009): builds are identified by an automatic stamp (build time
  + short commit) on Settings > Info. Latest work: Settings (Info, Source code link, Delete my
  character). API moved to /api/v1 with error codes and compatibility rules (spec 011, see
  CLAUDE.md). Profile (010) is built: your page lists Inventory, Profile, Settings.
  Spec 012 pixel-art icons is built: 33 icons, 48 x 48, in `frontend/public/icons`, listed in
  `frontend/src/icons.ts`. The old image folders and cutting scripts are deleted (follow-up release). Crossroads and Peachyville are marked for redrawing; the user can send 48 x 48
  art for any icon (drop it in `frontend/art/pixel/<id>.png`, rerun the script).
  Spec 014 UX polish is built (preloaded and cached icons, no loading flashes, iOS slides, sheets,
  press feedback, Reduce Motion, launch pictures and a full-screen loading screen). Ask the user
  for a new screen recording (AC-9). Spec 013 rate limits is approved and next. Gameplay (farming, shop, fishing) waits until the user is ready. Before that, v0.14: inventory (spec 008). Your page lists an Inventory row (backpack)
  that opens a 3-wide grid of item tiles. New characters start with 10 Gold and 1 Fishing pole
  (saved together with the character). The user's test farm has an empty backpack (their choice).
  The placeholder tables and `crops.ts` are gone (migration 0005, applied live). v0.13: your page's top-right icon is the waving farmer; "back" is now the
  first content row (‹ on the left, Crossroads icon, "Back to the main menu") on every menu below
  the Crossroads, and every menu bar shows "Peachy Acres" above the title. v0.12: the Crossroads lists its first item, "Go to Peachyville" (row:
  icon, name, one line, ›), which opens the Peachyville menu ("Coming soon"), spec 007.
  v0.11: the player page (your icon, top left; "Coming soon"; "‹ Crossroads"
  back) and menu-info pop-ups (menu icon, top right), spec 006. v0.10 (menu bar: small "Peachy Acres" above the menu name, no version;
  the plain bar on sign-in/setup/offline still shows the version). v0.09: the Crossroads main menu (spec 005, empty, "Coming soon") after
  farm setup (004), character creation (003) and passkey sign-in (002). All wait for the
  user's on-device check. v0.05: the user's pixel-art peach is the app icon and shows on the install
  page. v0.04 removed the bottom menu (user's call); the iOS bottom gap is parked in `docs/issues/001-ios-bottom-gap.md`. Do not pick it up until the user asks.
- Repo: GitHub `BrandonDevMn/PeachyAcres`, branch `main`. Tests: 303 frontend and 112 backend;
  coverage 99.0% frontend, 99.6% backend (thresholds 90%, 100% for `src/game`). Typecheck and build are clean.
- The game has no gameplay yet. After sign-in, character and farm setup players land on the
  Crossroads (menu top bar: their icon left, small "Peachy Acres" above the menu name, menu icon
  right), which
  says "Coming soon". Only spec 001 (mobile layout, PWA, install gate) exists, and it is built.

## Do first

1. Ask for a screenshot of v0.05: the install page in Safari (icon above the headline) and the
   Home Screen icon. iOS keeps the old icon until the app is deleted and added again.
2. Ask the user to run spec 002 AC-11 on the iPhone: Create my farm, close and reopen (no
   prompt), delete and reinstall, Sign in with Face ID gets the same farm. Plus once on a desktop.
3. Spec 003 is built: after Create my farm, a generated name (reroll) and one of 21 icons. The
   one farm in the live database (the user's test farm) has no character and will see the
   character screen. Changing name/icon later is wanted, in the first menu spec. The user kept
   spec 002's two buttons on purpose (asked about one button, chose to keep two).
4. Spec 004 is built: random farm name (one word + place word, not unique, reroll) and one of 4
   farm pictures (looks only). The live database has 1 farm with a character and no farm
   profile, so the user will see the farm screen next.
5. Done 2026-12-18: the placeholder schema was dropped in spec 008 (user's choice).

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
