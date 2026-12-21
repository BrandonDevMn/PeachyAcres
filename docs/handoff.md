# Handoff

Last updated: 2026-12-21 (after change 061). Keep this to one screen: what's next and what's waiting on the user.
In-flight work is whatever is in `docs/changes/`; how to release is `docs/tech/deploy.md`.

## Now

- The docs restructure (change 058) is finished: reference docs in `docs/design/`, `docs/ux/` and
  `docs/tech/`, every game number in `backend/src/shared/balance.ts`, rule IDs cited by tests (a
  test fails if a rule has none). The old specs, ai-notes and ux-handoff are gone (git has them).
  The user reviews the new docs at their own pace; fix anything they flag.
- Change 060 shipped: the launcher (SHELL-14) replaces the Crossroads, the ☰ menu, ⓘ, Peachyville
  and the You page; the game opens on the empty launcher (SHELL-15); the farm page shows stats
  (FARMUI-1); Profile has the card, skills and Share (BAG-6, BAG-7). No API or migration change;
  migrations 0001 to 0020 applied live.
- Change 061 shipped: the deploy applies new migrations itself (`npm run deploy:ci`, DEPLOY-5);
  hand-applying is for emergencies only (DEPLOY-7). Releases are now just commit and push.

## Waiting on the user

- **Device checks** (the `(device)` rules): FE-5 (installed app, safe areas), SHELL-11 (nothing
  scrolls on the main screens), SHELL-13 (footer through the home indicator), ACCOUNT-5 (reinstall
  and sign in again). Also never checked on the phone: Community Center and Mailbox, plots, barns
  and cows, coops and chickens, typed names, farm editing, admin, skills, levels, casino,
  Cavaliers. Ask for screenshots.
- **Screenshots from change 059** (2026-12-21): the cow confirm sheet, and the News Board's
  December blessing.
- **Screenshots from change 060** (2026-12-21): the footer with the longest values on one row; the
  launcher open, top and bottom; the Welcome arrow lining up with the button; SHELL-11 on the
  empty launcher, farm page and Profile (Profile may not fit without scrolling).

## Next

1. Whatever the user asks; new work starts as a change file (CLAUDE.md, "Change workflow").
