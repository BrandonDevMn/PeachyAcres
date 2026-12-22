# 074 News Board: jobs, hearts and updates

**Status:** Approved (2026-12-22)
**Touches:** new `docs/design/news-board.md` (prefix `NEWS`), `docs/design/time.md`,
`docs/design/library.md`, `docs/design/town.md`, `docs/ux/app-shell.md`, `docs/INDEX.md`,
`balance.jobs`, a migration.

## Goal

The News Board becomes a place to come back to every day: the blessing on top, then a Jobs tab with
errands for the townspeople and an Updates tab that says what changed in the game. Jobs earn hearts,
shown on a new Relationships page.

## Rules

News Board (`docs/design/news-board.md`, new):

- **NEWS-1** This month's blessing (TIME-10) is always at the top. Under it are two tabs, "Jobs" and
  "Updates". Every visit opens on Jobs.
- **NEWS-2** A job is one townsperson asking for `balance.jobs.quantity` of one item. Each player has
  their own jobs. The item goes in turn: Oak Wood, Trout, Stone, then Oak Wood again. The person is
  any of the 11, at random each time: one person can have several jobs at once, and people with full
  hearts still ask.
- **NEWS-3** On each new game day, expired jobs go, and then the board fills up to
  `balance.jobs.onBoard`. A job finished today is replaced tomorrow, not at once.
- **NEWS-4** A job lasts `balance.jobs.lastsDays` game days, counting the day it appears, and shows
  how many are left. An expired job costs nothing and takes no hearts.
- **NEWS-5** Finishing a job takes the items and pays `balance.jobs.payTimes` what a shop pays for
  them (`balance.shops.buys`), and adds 1 heart with that person, all in one write: two taps never
  pay twice. It costs no energy and no time. Refusals: too few items, 409 `not_enough`; a job that's
  done or expired, 404.
- **NEWS-6** Each townsperson has 0 to `balance.jobs.maxHearts` hearts. They never go down. A job for
  someone with full hearts still pays Gold. Hearts do nothing else yet.
- **NEWS-7** Relationships, a tile in the launcher's You section, lists all 11 townspeople in the
  town's order: picture, name, place and a row of hearts, filled and empty.
- **NEWS-8** Updates lists every version, newest first. A version is titled with its date in UTC
  ("December 22, 2026") and has a few short bullets. Where a bullet's subject has a book, it points
  to Shelf Help. The versions are in `frontend/src/updates.ts`.
- **NEWS-9** (manual) Claude adds a version only when the user asks, covering everything released
  since the last one. A second one on the same day adds to that day's version.

Elsewhere:

- **TIME-10** (changed) The blessing's words stay; the rest of the board is NEWS.
- **SHELL-14** (changed) You: Profile, Relationships, Settings, Bag, Welcome, Admin. The News Board's
  little text becomes "Jobs & updates" (TOWN-1; Claude's suggestion).
- **LIB-2** (changed) A new book, "Jobs and hearts", after "The town goal and medals".

## Numbers

`balance.jobs`, all the user's: `onBoard` 3, `quantity` 10, `payTimes` 2, `lastsDays` 7,
`maxHearts` 10. So wood and stone pay 40 Gold and Trout pays 100.

## Tech notes

- Migration (additive): a jobs table, a hearts table, and per farm the last day filled and whose
  turn the item is. The board fills when it's first read on a new day: no ticking.
- Deleting a farm deletes its jobs and hearts.

## Acceptance

- Doesn't wait for 073's art. The first Updates post lists what is live when this ships.
- Pictures needed from the user: `menu-relationships`, `game-heart-full`, `game-heart-empty`.
- Phone screenshots: both tabs, a finished job, Relationships.

## Open questions

- The user's approval.
