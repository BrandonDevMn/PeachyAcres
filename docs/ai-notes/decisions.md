# Decisions

Newest first. Format: what we chose, why, and what we rejected.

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
