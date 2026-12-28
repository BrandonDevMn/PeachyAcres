# 202 The mini games move to the casino

**Status:** Approved (Draft → Approved → deleted when built; git keeps it)
**Touches:** `docs/design/mini-games.md`, `casino.md`, `docs/ux/action-screens.md`, `misc.md`, `library.md`, `balance.miniGames`, `CLAUDE.md`, `backend/src/routes/mini-games.ts`. No migration.

## Goal

Tug of War, Dig Site and Chop Chop leave beta and become free games for one at The Lucky Peach. Fishing, Mining and Foraging have their button and Auto for everyone.

## Rules

- **MINI-1** (changed) Tug of War, Dig Site and Chop Chop are on Lola's Games tab, each with its own page, for everyone. They're for one player.
- **MINI-2** (changed) They cost nothing and give nothing: no Peachies, energy, XP, items, tool wear or Fishe-dex. They run on the phone, and the server knows nothing of them.
- **MINI-3** (changed) A round of Tug of War is `rounds.fish` fish, one of Dig Site hides `rounds.finds` things, and one of Chop Chop is `rounds.logs` logs.
- **MINI-4** (changed) A round ends with a score, and the best one is kept on the phone for each farmer. A new best says so. Leaving a round early counts for nothing.
- **MINI-16** (new) Tug of War: `score.fish` for each fish landed, and `score.second` for every whole second left of its `seconds`. Dig Site: `score.find` for each thing uncovered, and
  `score.swing` for every swing left once all are found. Chop Chop: `score.chop` for each chop, `score.hive` for each beehive tapped, and `score.second` for every whole second left once the tree is down.
- **MINI-5**, **MINI-6**, **MINI-8** (removed) The server's finds, stages, and fish that got away.
- **MINI-7**, **MINI-9**, **MINI-10** (changed) As now, without the finds, cards and Fishe-dex.
- **MINI-12** (changed) A game fills the screen. It says how to play and the best score, and waits for Start. The way out, or another app over it, stops it and asks. The end shows
  the score, Play again and Done.
- **CASINO-8** (changed) The Games tab lists Slots, Blackjack, Hay There, Tug of War, Dig Site and Chop Chop with their cost.
- **MISC-18** (changed) Delving is the only thing in beta.

They need the internet like the rest of the farm (OFF-2): the user's choice.

## Numbers

`rounds`: 5 each, as now (the user's). `score`: fish 100, find 100, hive 50, swing 20, chop 10, second 5. All Claude's picks, to tune once played.

## Tech notes

- Deleted, the user's yes (2026-12-28): `routes/mini-games.ts`, `game/mini-games.ts`, `shared/mini-games.ts`, their tests, and `miniGames/kept.ts`. This is an exception to BE-7, for a
  beta feature: a page still open on the old version says it can't reach the farm until it's reloaded, and a round it had under way is lost, with its energy.
- `mini_rounds` stays until a later release, like solitaire's old table; deleting a farm still clears it.
- CLAUDE.md's "Three exceptions" become two.

## Acceptance

Fishing, Mining and Foraging look the same with Beta features on and off. On the phone: a round of each (MINI-14).

## Open questions

None.
