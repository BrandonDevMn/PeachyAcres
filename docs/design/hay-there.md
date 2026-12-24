# Hay There

Rule prefix: `HAY` · Numbers: `balance.hayThere` · Code: `frontend/src/hayThere.ts` (the flight),
`components/HayThereScreen.tsx`, `backend/src/shared/hay-there.ts` (numbers both sides use),
`routes/casino.ts` · Place: [casino.md](casino.md)

Lola's fourth game: a hen who would rather not be flying, and a great deal of hay.

- **HAY-1** A run costs `energy` energy and no Peachies, taken when Fly is tapped. Without it, a tap on
  Fly opens "Out of energy" (DS-20).
- **HAY-2** The hen falls; a tap anywhere on the picture (or Space) flaps her up. The first tap starts the
  flight. Towers of hay come from the right, each with one gap. Touching hay or the ground ends the
  run; the top of the sky only stops her. A tower counts as one bale once she's past it.
- **HAY-3** Gaps are placed at random, never so far from the last one that she can't get there. The flight
  is worked out in steps of the same length on every phone, whatever its screen's speed.
- **HAY-4** Every `harderEvery` bales it gets faster by `speedStep` and the gaps tighter by `gapStep`,
  `hardestAfter` times at most. It can always be survived: a test looks ahead for a way
  through on the hardest part.
  *Tuning:* one flap lifts her about 53 and she's 24 tall, so a gap needs 77 before any mistake is allowed.
  Numbers tried and how they felt: [issue 002](../issues/002-hay-there-difficulty.md).
- **HAY-5** Every `balesPerGold` bales pays 1 Peachy, with no cap (the user's choice).
- **HAY-6** Leaving the page or the app ends the run, and what it won is kept. A claim that didn't get
  through is made again when the page next opens. No scores are kept: the end says how many bales
  and how many Peachies, in plain words.
- **HAY-7** A run makes one call when it starts and a second only if it won Peachies (BE-15). The server
  believes the phone's count, with two checks: each run is paid once, and it refuses more bales than
  could be passed at top speed in the time since the run started. A new run ends the last.
  *Why:* a call a flap would use up the rate limit (BE-15), and the user isn't worried about cheating at these stakes (2026-12-22). The time check isn't a cap; an honest run never meets it.
- **HAY-8** The page shows The Lucky Peach's banner. The hen, bale, backdrop and icon are the user's art;
  every other copy of the backdrop is flipped so its edges meet. With Reduce Motion the backdrop
  stands still. After a crash she tumbles to the ground before the result shows, and Fly again waits `BREATHER_MS`, so a last flap doesn't pay for a new run.

## Ideas / not now

- A best score or a town leaderboard: not chosen (the user, 2026-12-22).
- Lola's own lines for it: when the user writes some.
