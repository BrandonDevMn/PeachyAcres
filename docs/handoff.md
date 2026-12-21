# Handoff

Last updated: 2026-12-20. Keep this to one screen: what's next and what's waiting on the user.
In-flight work is whatever is in `docs/changes/`; how to release is `docs/tech/deploy.md`.

## Now

- **Change 058, docs restructure** (approved 2026-12-20): moving the old `docs/specs/` and
  `docs/ai-notes/` into reference docs, one system per commit, pushed without waiting for review
  (the user reviews afterwards). The checklist in the change file says what's done and what's next.
- The game itself: everything up to old spec 057 is built and live, tests green
  (825 frontend, 676 backend), migrations 0001 to 0020 applied live.

## Waiting on the user

- **Device checks** of the app shell (☰ menu, footer against the iPhone's bottom strip, nothing
  scrolling on the Crossroads, farm, You page and action screens) and of everything added since
  the News Board: Community Center and Mailbox, plots, barns and cows, coops and chickens, typed
  names, farm editing, the admin panel, skills, levels, the casino, Cavaliers. As systems move
  into reference docs, these become `(device)` rules; list the unchecked ones here.
- **Daisy has no line for buying a chicken** (she says where it went). Ask for one in her voice.
- **Buying a cow or chicken has no confirm** (plots and buildings do). Ask whether they want one.
- **Prices set "for now"** (Claude's picks): milk 20 Gold, egg 10 Gold.
- **Peachyville's ⓘ text still says "Soon you will shop…"**: the shops are open. Ask whether to
  reword it.
- **December's blessing** is empty on purpose: "probably animal related" later.

## Next

1. Continue change 058 with the next unchecked system in its checklist.
