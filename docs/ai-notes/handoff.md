# Handoff: where the project stands

Last updated: 2026-12-18, end of the session. Update this file at the end of every session.

## Live state

- Live site: https://peachyacres.2cgyzybd7r.workers.dev (one Cloudflare Worker serves the API
  and the built frontend). Every push to `main` builds, tests and deploys it.
- Latest build is **v0.05**: the user's pixel-art peach is the app icon and shows on the install
  page. v0.04 removed the bottom menu (user's call); the iOS bottom gap is parked in `docs/issues/001-ios-bottom-gap.md`. Do not pick it up until the user asks.
- Repo: GitHub `BrandonDevMn/PeachyAcres`, branch `main`. Tests: 136 frontend and 20 backend,
  100% coverage in both. Typecheck and build are clean.
- The game has no gameplay yet. The screen says "The farm is open!" with no menu. Only spec 001 (mobile layout, PWA, install gate) exists, and it is built.

## Do first

1. Ask for a screenshot of v0.05: the install page in Safari (icon above the headline) and the
   Home Screen icon. iOS keeps the old icon until the app is deleted and added again.
2. Spec 002 passkey sign-in is **Draft**. The user chose passkeys only (no guest, no email, no
   Apple/Google), flow: install gate, then passkey sign-in, then the game. Work through its open
   questions one at a time. No code until the user approves it.

## Built and working (confirmed on the user's iPhone)

- Install gate: phones that are not running the installed app see "Peachy Acres plays as an
  app" with iPhone or Android steps. Desktops and localhost are not gated.
- No bouncing: `html` and `body` are locked, only the content area scrolls (AC-11).
- Top bar with the version number next to the title (`frontend/src/version.ts`, changed by
  hand, v0.05 now). The user chose the "v0.01" format: "v" plus two decimals.
- Offline screen, rotate-your-phone screen, update prompt, service worker, icons, manifest.

## Not decided yet (ask the user, do not invent)

- How the version number should be bumped (by hand per request, or on every push).
- What to do with the leftover placeholder code from the deleted farming spec
  (`backend/src/game/crops.ts`, the schema, `backend/migrations/0001_init.sql`). Claude
  recommended removing it; the user never answered.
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
