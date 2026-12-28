# Golf

Rule prefix: `GOLF` · Numbers: `balance.golf` · Code: `frontend/src/golf/` (`courses.ts`, `physics.ts`, `game.ts`; `shapes.ts` is written by
`make-golf.py`), `components/golf/GolfScreen.tsx`

Mini golf on the farm, played in a [room](rooms.md) (free, for nothing: ROOM-2). The user's choice (2026-12-26) unless it says otherwise; the course
layouts are Claude's.

## A game

- **GOLF-1** A game is 4 holes: Spring, Summer, Fall, Winter. Everyone finishes a hole before the next. Each season has 4 courses, and which one a game has is
  random, each as likely. The host's phone picks all four at the start, so everyone plays the same.
- **GOLF-2** Players take turns, one shot each, until everyone is in the hole or has had `balance.golf.maxShots`. Who shoots first moves along by one each hole.
- **GOLF-3** A hole scores the shots it took, or `maxShots` + 1 when the ball isn't in. The lowest total wins, and ties share the win. Scores show after
  each hole and at the end.
- **GOLF-4** A ball comes onto the course at the tee on its owner's first turn, and stays where it stops.
- **GOLF-5** Drag anywhere to aim and let go to shoot: the ball goes the opposite way, harder the longer the drag. An arrow shows the direction and power,
  and everyone sees it. A drag back to its start is no shot.
- **GOLF-6** A ball over the hole drops in when it's slower than `sinkSpeed`; faster, it rolls on. Balls bump each other, and one knocked in is in.
- **GOLF-7** A turn lasts `turnSeconds`. When it runs out it counts as a shot and the turn passes.
- **GOLF-8** When someone leaves, the rest play on without their ball. With one player left the game ends. Villagers count as players.

## The courses

- **GOLF-9** Every course is the same size, 3 wide to 4 tall, in its own units; the screen only scales it.
- **GOLF-10** Fences, hay bales, rocks, cows and chickens stay put and balls bounce off. Animals don't move.
- **GOLF-11** Each season has its own ground and things to smash. They break when hit, slow the ball, and stay broken for that hole.

  | Hole | Ground | Smashed |
  | --- | --- | --- |
  | Spring | Pond: the ball goes back to where it was; the shot counts | Clay pots |
  | Summer | Tilled soil: slows the ball | Crates |
  | Fall | Leaves: slow the ball | Pumpkins |
  | Winter | Ice: the ball hardly slows | Snowmen |

- **GOLF-21** No straight shot from the tee finishes a hole: not one that touches nothing, not one through things that smash, and not one that only comes back
  off what's behind the hole. A shot that bounces on its way may go in.
  *How:* a test plays every shot aimed within 10 degrees of the hole, on all 16; any that touches nothing is one of those.
- **GOLF-22** What's on a course has a colored edge: red stops the ball (fences inside the course, hay bales, rocks, cows, chickens), yellow slows it and stays (soil, leaves),
  green slows it and breaks (pots, crates, pumpkins, snowmen), and blue sends it back (the pond). Ice has none, and nor does the fence around the course.
- **GOLF-12** A hazard's edge is its picture's edge (the pond's, its water's). Tall things are only hit at their base, and the flag fades when a ball is behind it.
- **GOLF-13** A shot is a pure function of the course, the balls, the angle and the power, in fixed steps (`STEP`). The phone that shoots sends the aim and how
  everything ended. The others play the same shot, then take that ending.
  *Why:* two phones may round differently; taking the ending means they never drift apart.

## Villagers

- **GOLF-14** On a villager's turn the host's phone tries a few shots (`tries`), takes the one that ends best, and turns its aim and changes its power by a random
  amount, up to `aim` and `power`. They aren't very good, and they aim for only `balance.rooms.villagerSeconds`.
- **GOLF-15** Lola is the best, then five fair ones and six easy ones (`SKILL`). Who is which is Claude's pick.
- **GOLF-16** Once every person is done with a hole, the villagers finish it at once, unseen.
  *Why:* the user doesn't want villagers to waste players' time.

## The screen

- **GOLF-17** A game fills the screen with nothing else of the app on it. Above the course are the hole, the turn's clock, and everyone's portrait with their
  ball and shots; below it Leave, whose turn it is, and the shots left. Leave (or Escape) asks "Leave the game?".
- **GOLF-18** Every ball has a thin light ring, so it shows on every ground.
- **GOLF-19** With Reduce motion broken things just go, instead of flying apart.
- **GOLF-20** (device) A game is smooth, and holding or dragging doesn't select, zoom or scroll.

## Ideas / not now

- Everyone shooting at once, if turns are slow with 8 players.
