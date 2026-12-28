# 200 Sixteen golf holes, with colors

**Status:** Approved (Draft → Approved → deleted when built; git keeps it)
**Touches:** `docs/design/golf.md`, `frontend/src/golf/`, the library's Golf page. No server change, no migration.

## Goal

No hole is finished by just shooting straight, you can see what each thing does, and games differ: four holes for each season, one of each a game.

## Rules

- **GOLF-1** (changed) A game is 4 holes: Spring, Summer, Fall, Winter. Everyone finishes a hole before the next. Each season has 4 courses, and which one a game has is
  random, each as likely. The host's phone picks all four at the start, so everyone plays the same.
- **GOLF-21** (new) No straight shot from the tee finishes a hole: not one that touches nothing, not one through things that smash, and not one that only comes back
  off what's behind the hole. A shot that bounces on its way may go in.
  *How:* a test plays every angle and power on all 16.
- **GOLF-22** (new) What's on a course has a colored edge: red stops the ball (fences inside the course, hay bales, rocks, cows, chickens), yellow slows it and stays (soil, leaves),
  green slows it and breaks (pots, crates, pumpkins, snowmen), and blue sends it back (the pond). Ice has none, and nor does the fence around the course.
- **GOLF-14** (unchanged) Villagers find their way on every course by its `way`.

## Numbers

None in `balance.ts`. The layouts and the shades of the four colors are Claude's picks.

## Tech notes

- Measured on 2026-12-28, 138,240 shots a hole: Spring, Summer and Fall already pass GOLF-21. Winter doesn't: 973 shots finish it, and the most common way is past the hole and in
  off the back fence. Winter's layout gets something solid in the way; the other three stay as they are.
- 12 new layouts, from the art there is.
- `GolfPlay` carries which courses were picked.

## Acceptance

Villagers finish all 16 within `maxShots` as often as on today's. On the phone: a screenshot of a hole in each season, to see that the colors read well on every ground (GOLF-20).

## Open questions

None.
