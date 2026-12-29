# News Board: jobs, hearts and updates

Rule prefix: `NEWS` · Numbers: `balance.jobs` · Code: `backend/src/game/jobs.ts`,
`routes/jobs.ts`, `shared/townspeople.ts`, `frontend/src/components/NewsBoardScreen.tsx`,
`RelationshipsScreen.tsx`, `frontend/src/updates.ts` (every version's words)

A Town tile to come back to every day: this month's blessing, errands for the townspeople that earn
Peachies and hearts, and what changed in the game.

## The board

- **NEWS-1** This month's blessing (TIME-10) is always at the top. Under it are two tabs, "Jobs" and
  "Updates". Every visit opens on Jobs.

## Jobs

- **NEWS-2** A job is one townsperson asking for `balance.jobs.quantity` of one item. Each player has
  their own jobs. The item goes in turn: Wood Planks, Stone, then Wood Planks again. The person is
  any of the 10, at random each time: one person can have several jobs at once, and people with full
  hearts still ask. A stored job from `timber` is Walter's, and a stored one for Trout or Oak Wood stays until it's done or expires.
- **NEWS-3** On each new game day, expired jobs go, and then the board fills up to
  `balance.jobs.onBoard`. A job finished today is replaced tomorrow, not at once. The board fills on
  the first read of the day (no timers), once even if two reads arrive together.
- **NEWS-4** A job lasts `balance.jobs.lastsDays` game days, counting the day it appears, and shows
  how many are left ("Last day" on the last). An expired job costs nothing and takes no hearts.
- **NEWS-5** Finishing a job takes the items and pays what a shop pays for them
  (`balance.shops.buys`) plus `balance.jobs.bonusPercent`, to the nearest Peachy, and adds
  `balance.jobs.heartsPerJob` of a heart with that person, all in one write: two taps never
  pay twice. It costs `balance.jobs.energy` energy and no time. Refusals: too few items, 409 `not_enough`; too little energy, 409 `too_tired`; a job that's
  done or expired, 404. The button says how many you have when that's too few.

## Hearts

- **NEWS-6** Each townsperson has 0 to `balance.jobs.maxHearts` hearts, counted in quarters. They never go down. A job for
  someone with full hearts still pays Peachies. Hearts do nothing else yet.
  *Why quarters:* a whole heart a job filled them too fast (the user, 2026-12-23).
- **NEWS-7** Relationships, a tile in the launcher's You section, lists all 10 townspeople in the
  town's order: picture, name, place and a row of hearts: filled, part filled from the left, and empty.

## Updates

- **NEWS-8** Updates lists every version, newest first. A version is titled with its date in UTC
  ("December 22, 2026") and has a few short bullets. Where a bullet's subject has a library page, a link under
  it opens that page (LIB-11). The versions are in `frontend/src/updates.ts`.
- **NEWS-9** (manual) Claude adds a version only when the user asks, covering everything released
  since the last one. A second one on the same day adds to that day's version.

## Ideas / not now

- Hearts earning something: better prices, a gift at full hearts, new lines in Talk (the user,
  2026-12-22: just for show for now; hearts already earned will count).
- A daily chat that builds friendship (offered 2026-12-22).
- Jobs for each season's own fish, a Skip button, taking turns (offered and declined 2026-12-22).
