# Handoff: where the project stands

Last updated: 2026-12-19 (spec 052). **Update this file at the end of every session.** It is written so a
new AI (or person) can take over with no other context. Read it top to bottom, then
[`CLAUDE.md`](../../CLAUDE.md), [`how-we-work.md`](how-we-work.md) and
[`codebase-map.md`](codebase-map.md).

## In one paragraph

Peachy Acres is a cozy, menu-based farming RPG (Farm RPG / Stardew style) played as an installed
PWA on the user's iPhone. One Cloudflare Worker serves a Hono API (D1/SQLite via Drizzle) and a
React + Vite + Tailwind frontend. Specs 001 to 057 are all **Built**; every change is spec-first,
approved by the user, test-first, and pushed to `main`, which deploys automatically. Database
migrations are **not** automatic: apply each one to the live database before pushing the code
that needs it (see "Deploying" below).

## The user

- **Brandon** (GitHub `BrandonDevMn`), the owner. Plays as the character **brandon04**, who is the
  game's only **admin** (spec 051). Tests on an iPhone 17 Pro Max (installed app) and sends
  screenshots, screen recordings and art zips. Doesn't watch the sandbox.
- Wants: questions **one at a time** (multiple-choice tool), specs approved before code, a
  commit and push after every approved change, a short report at the end. "hold on" means stop
  now and wait. More in [`how-we-work.md`](how-we-work.md).
- **Never draw or generate images.** Write an art request as one copy-paste block; the user gets it
  made and sends a zip (often with a CHARACTER.md and names). Import it; see "Art" below.
- **No personal data**: no PII, passwords or card numbers stored. Passkeys only. IP addresses are
  only rate-limit keys, never stored. The player is the session cookie's farm (spec 024).

## Live

- Site: https://peachyacres.2cgyzybd7r.workers.dev (the sandbox can't open it; the user tests).
- Repo: GitHub `BrandonDevMn/PeachyAcres`, branch `main`, cloned at `/home/claude/peachyacres`.
- Cloudflare account `40b8194799ec216fe6625eb6b8432a08`; Worker `peachyacres`; Workers Build tag
  `937c6f64357b4c8ebec2cff4c798869d`; D1 database `peachy-acres`, id
  `925d34c6-b9f6-4aa4-8f76-fd7539ff40ee`. These are identifiers, not secrets.
- **Applied live: migrations 0001 to 0020** (all of them, as of 2026-12-19; 0017 skills, 0018 character level, 0019 casino, 0020 dogs).
- Tests: 818 frontend, 672 backend; coverage about 98% each (thresholds 90%, 100% for
  `backend/src/game/**`). Typecheck clean.

## Deploying (read this before you push)

1. **A push to `main` is a release.** Cloudflare Workers Builds runs
   `npm run build && npm run typecheck && npm run test:coverage`, then deploys. A failing test
   or coverage drop blocks the deploy (the live game stays as it was). It takes about 4 minutes.
2. **Migrations are manual and come first.** If the change adds a file in `backend/migrations/`,
   apply it to the live D1 **before** pushing, because the new code expects the new tables. Old
   code must keep working on the new schema (CLAUDE.md: additive only). Two ways:
   - From the sandbox (what has been done every time): the Cloudflare connector tool
     `mcp__Cloudflare__execute` (load with ToolSearch). POST
     `/accounts/40b8194799ec216fe6625eb6b8432a08/d1/database/925d34c6-b9f6-4aa4-8f76-fd7539ff40ee/query`
     with `{ "sql": "..." }`, **one statement per call** (strip comments and the
     `--> statement-breakpoint` lines), then
     `INSERT INTO d1_migrations (name) VALUES ('00NN_name.sql')` so wrangler won't run it again.
     Then read back `sqlite_master` / `pragma_table_info` to confirm.
   - From a machine with wrangler signed in: `npm run db:migrate:remote --workspace backend`.
   - Before a migration that adds a unique index over existing data, check the live data first
     (0012 checked that farm names were already distinct).
3. **Check the build** with the same tool: GET
   `/accounts/40b8194799ec216fe6625eb6b8432a08/builds/workers/937c6f64357b4c8ebec2cff4c798869d/builds?per_page=1`.
   Success is `status: "stopped"`, `build_outcome: "success"` and your commit hash.
4. Run the CI check locally first (it also stamps the build like CI does):
   ```bash
   cd /home/claude/peachyacres
   WORKERS_CI=1 WORKERS_CI_COMMIT_SHA=feedbeef123 node scripts/write-build-info.mjs >/dev/null \
     && timeout 295 npm run test:coverage > /tmp/cov.log 2>&1; echo EXIT $?
   git checkout -q backend/src/shared/build-info.ts   # don't commit the fake stamp
   npm run typecheck
   ```
5. Commit as Claude and push with a retry (the proxy sometimes drops a push):
   ```bash
   git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -qm "Spec 0NN: ..."
   for i in 1 2 3; do git -c push.negotiate=true push -q origin HEAD:main && break; sleep 5; done
   ```

## What the game has (all built and live)

Spec files in `docs/specs/` are the source of truth; `docs/specs/README.md` is the index.

- **Accounts:** passkey sign-in (002), character (003) and farm (004) setup with **typed names**
  (047: 3–20 letters/numbers/spaces/-/', unique ignoring case, a small rude-word list, a dice
  for suggestions), Profile (010), Settings with delete-everything (009), rate limits (013),
  player isolation (024), API rules and backwards compatibility (011).
- **App shell (052, replacing 031's HUD and tabs):** a one-row top bar (‹ Back, or ☰ on the
  Crossroads; the name; ⓘ), a footer (Home, energy, health, Gold, "Spring 11", Bag), a ☰ menu that
  slides in from the left (every place, Bag, Mailbox, You, Settings, Admin), Back always goes to
  the page's parent, and the Crossroads is a list of five place rows. Go fishing/mining/The Woods
  open this season's place directly (no in-between list). Action screens: 120 pt banner, button
  right under it. Sheets and toasts as before (032–035). Pages open with what the game already
  knows (read on the Crossroads) and refresh in place (052 rule 10).
- **Time:** each player's own calendar (019): four 30-day seasons, Spring/Summer/Fall/Winter
  (036; ids stay `sprong`, `soomer`, `fumble`, `winturr`). **Sleep** (022) moves a day and
  refills energy and health. **Monthly blessings** (042) follow the real month in UTC.
- **Gathering:** fishing (020, 021), mining (025), foraging (037): 10 energy, a tool, d100 51+
  finds, a second die for the season's rare find. **Battles** (039) on a d20 of 1–4; a **Sword**
  (041) is needed to attack.
- **Farming:** a 10-slot field per **plot** (029, 044; Plot 2 costs 250 Gold, then doubling).
- **Town (Peachyville, a 2-column grid, 046):** Gill (fish, 023), Rocky (stone, 026), Petunia
  (seeds/crops, 030), Timber (wood, 038), Marnie (battle keepsakes, 040), Bonnie (Community
  Center, 043), **Lola McLucky** (casino: Slots and Blackjack, 2 Gold + 5 energy a play, a win
  pays 3; slots win on d100 51+; blackjack ties lose, dealer draws to 17, 055), **Walter McHammer** (carpenter: barns and coops, 045, 050), **Daisy McMoo**
  (livestock: pail, feed, cows, chickens; buys milk and eggs, 048, 050), the News Board (042).
  Every tool is a free starter from its shop (027, 041); new characters start with nothing.
- **Community Center (043):** a weekly server-wide goal, a leaderboard, medals by mail to the
  farm's **Mailbox**.
- **Animals (045, 048, 050):** barns (4 stalls) with cows and milk; coops (4 nests) with chickens
  and eggs. 1 feed fills a building's trough; sleeping feeds the animals there; collecting is 1
  energy, once a day, 50% if fed, with the Milk pail. Names and moving between buildings.
- **Cavaliers (056):** Walter builds dog beds (50 Oak Wood + 50 Gold, doubling), one dog per bed;
  Daisy sells Cavaliers (200 Gold, Blenheim or Black and tan, random name from the user's 30). The
  farm's Dogs page sends each dog on one adventure a day (5 energy, Ranching chance, d3: Oak Wood,
  Stone or Trout, 1 Ranching XP), one at a time or Send all.
- **Farm editing (049):** tap the Farm banner (pencil) to change the farm's name and picture.
- **Skills (053):** Fishing, Mining, Foraging, Farming (XP from watering; abundant harvest),
  Ranching (cows and chickens), Combat (Run is a d100). 1 XP per try, L × 10 XP per level, no
  cap, chance 49% + level (≤100), blessings add on top. You page section, "Mining Lv 3 · 51%" on
  action screens, a level-up toast. The user's skill icons are in.
- **Character level (054):** ⌊sum of skill levels ÷ 10⌋ + 1 (new players: sum 6, level 1). Each
  level above 1 adds +10 max energy and +1 max health (stored in energy_max/health_max, raised
  with `characters.level` in one guarded write). Automatic, no refill. Footer "Lv N", You card,
  Admin list, a toast that wins over the skill's.
- **Admin details (057):** the list is last played first with level and date-and-time stamps; a
  player's page has Summary (level, battle, Blackjack hand, letters), Bag (edit), Skills, Farm and
  Animals tabs, read-only but for the Bag; Admin has its own icon (`menu-admin`).
- **Admin panel (051):** admins only (the `admins` table; brandon04), at the bottom of the You
  page: every player, their Bag, add/remove items (removals confirm), an audit log.

## Waiting on the user

- **Device check of the new UI (spec 052)**: the footer against the iPhone's bottom strip (issue
  001), the ☰ menu, nothing scrolls on the Crossroads, farm, You page and action screens.
- **Device checks** of everything since spec 042 on the iPhone (News Board, Community Center and
  Mailbox, Plots, barns/cows, coops/chickens, typed names, farm editing, admin panel).
- **Daisy has no line for buying a chicken** (she says where it went). Ask for one in her voice.
- **Buying a cow or chicken has no confirm** (plots and buildings do). Ask if they want one.
- **Prices set "for now":** milk 20 Gold, egg 10 Gold (chicken 100 was the user's pick).
- **December's blessing** is empty on purpose: "probably animal related" later (spec 042).
- Older open questions: `docs/deployment.md` (staging, custom domain, backups), issue 001 is closed.

## Ideas the user has mentioned (not specs yet; never build without a spec)

- An animal blessing for December (e.g. cows more likely to give milk).
- Selling cows/chickens back to Daisy (user said "not for now").
- Usable items in battle, better tools, more animals (the barn/coop code takes a third building
  as one more entry).

## Things to know (gotchas that cost time)

- The test clock `NOW` (`backend/tests/helpers/session.ts`) is 11 December 2026, a month with no
  blessing, so ordinary tests see the usual rules. Tests for a month use their own clock.
- Frontend tests use fake servers that **throw on unknown URLs**. A new fetch on a shared screen
  (Crossroads, Farm) breaks many tests unless it fails quietly (`.catch(() => {})`) or the fakes
  learn it. `frontend/tests/helpers/fakePlots.ts` answers `/me/plots`.
- `field_slots` has `CHECK (slot BETWEEN 1 AND 10)`; SQLite can't change a CHECK without a table
  rebuild, which breaks the two-step rule. That's why bought plots live in `plot_slots`.
- In a D1 batch that takes items, **delete the last ones before subtracting** (subtract-then-
  delete once removed a whole stack: bug in `bugs.md`).
- Every new `/api/v1/me` route needs a case in `backend/tests/routes/player-isolation.test.ts`
  (a watchdog test fails until it has one). New tables also go in its `TABLES` list and in
  `backend/tests/routes/health.test.ts`, and in account deletion (`routes/account.ts`).
- One frontend test (`carpenter-and-barns`, "the cost and what you have") failed once under a
  loaded full run and passed alone and in two reruns. If it repeats, look at its timing.
- `.npmrc` is a leftover local file the sandbox couldn't delete; it's in `.gitignore`.
