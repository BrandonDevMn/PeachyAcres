# Handoff

Last updated: 2026-12-21. Keep this to one screen: what's next and what's waiting on the user.
In-flight work is whatever is in `docs/changes/`; how to release is `docs/tech/deploy.md`.

## Now

- The docs restructure (change 058) is finished: reference docs in `docs/design/`, `docs/ux/` and
  `docs/tech/`, every game number in `backend/src/shared/balance.ts`, rule IDs cited by tests (a
  test fails if a rule has none). The old specs, ai-notes and ux-handoff are gone (git has them).
  The user reviews the new docs at their own pace; fix anything they flag.
- The game: no rule changed in the restructure. Tests green (837 frontend, 678 backend),
  migrations 0001 to 0020 applied live.

## Waiting on the user

- **Device checks** (the `(device)` rules): FE-5 (installed app, safe areas), SHELL-11 (nothing
  scrolls on the main screens), SHELL-13 (footer through the home indicator), ACCOUNT-5 (reinstall
  and sign in again). Also never checked on the phone: Community Center and Mailbox, plots, barns
  and cows, coops and chickens, typed names, farm editing, admin, skills, levels, casino,
  Cavaliers. Ask for screenshots.
- **Daisy has no line for buying a chicken** (she says where it went). Ask for one in her voice.
- **Buying a cow, chicken or Cavalier has no confirm** (plots and buildings do). Ask.
- **Prices set "for now"** (Claude's picks in `balance.ts`): milk 20 Gold, egg 10 Gold.
- **Peachyville's ⓘ text still says "Soon you will shop…"**: the shops are open. Ask whether to
  reword it.
- **"Half the time"** in the barn and coop help texts is only true at Ranching level 1 (the chance
  rises with the skill). Ask whether to reword.
- **December's blessing** is empty on purpose: "probably animal related" later.

## Next

1. Whatever the user asks; new work starts as a change file (CLAUDE.md, "Change workflow").
