# Handoff

Last updated: 2026-12-21 (after change 059). Keep this to one screen: what's next and what's waiting on the user.
In-flight work is whatever is in `docs/changes/`; how to release is `docs/tech/deploy.md`.

## Now

- The docs restructure (change 058) is finished: reference docs in `docs/design/`, `docs/ux/` and
  `docs/tech/`, every game number in `backend/src/shared/balance.ts`, rule IDs cited by tests (a
  test fails if a rule has none). The old specs, ai-notes and ux-handoff are gone (git has them).
  The user reviews the new docs at their own pace; fix anything they flag.
- Change 059 shipped: animal purchases confirm, Daisy's chicken line, the real Ranching chance in
  the barn and coop help, Peachyville's ⓘ text, and December's blessing (animals). Tests green
  (839 frontend, 684 backend), migrations 0001 to 0020 applied live.

## Waiting on the user

- **Device checks** (the `(device)` rules): FE-5 (installed app, safe areas), SHELL-11 (nothing
  scrolls on the main screens), SHELL-13 (footer through the home indicator), ACCOUNT-5 (reinstall
  and sign in again). Also never checked on the phone: Community Center and Mailbox, plots, barns
  and cows, coops and chickens, typed names, farm editing, admin, skills, levels, casino,
  Cavaliers. Ask for screenshots.
- **Screenshots from change 059** (2026-12-21): the cow confirm sheet, and the News Board's
  December blessing.

## Next

1. Whatever the user asks; new work starts as a change file (CLAUDE.md, "Change workflow").
