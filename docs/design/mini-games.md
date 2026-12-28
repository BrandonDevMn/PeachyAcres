# Mini games

Rule prefix: `MINI` · Numbers: `balance.miniGames` · Code: `frontend/src/miniGames/` (each game's rules, `score.ts`), `components/miniGames/` (the page and the screens)

Three quick games for one player at The Lucky Peach: Tug of War, Dig Site and Chop Chop. Free, and just for fun. The user's choice (2026-12-28).

## A round

- **MINI-1** Tug of War, Dig Site and Chop Chop are on Lola's Games tab (CASINO-8), each with its own page, for everyone. They're for one player.
- **MINI-2** They cost nothing and give nothing: no Peachies, energy, XP, items, tool wear or Fishe-dex. They run on the phone, and the server knows nothing of them.
- **MINI-3** A round of Tug of War is `rounds.fish` fish, one of Dig Site hides `rounds.finds` things, and one of Chop Chop is `rounds.logs` logs.
- **MINI-4** A round ends with a score, and the best one is kept on the phone for each farmer. A new best says so. Leaving a round early counts for nothing.
- **MINI-16** Tug of War: `score.fish` for each fish landed, and `score.second` for every whole second left of its `seconds`. Dig Site: `score.find` for each thing uncovered,
  and `score.swing` for every swing left once all are found. Chop Chop: `score.chop` for each chop, `score.hive` for each beehive tapped, and `score.second` for every
  whole second left once the tree is down.

(MINI-5, MINI-6 and MINI-8 are retired: the server's finds, stages, and fish that got away.)

## The games

- **MINI-7** Tug of War: each fish is its own fight, one after another. Hold to reel, let go when the fish pulls. `redSeconds` in the red and the line snaps, and a fish not
  landed in `seconds` gets away.
- **MINI-9** Dig Site: a grid of rock, with a set number of swings. A swing cracks a tile twice and the four beside it once; the third crack opens it. Each thing lies under
  a tile of its own, which glints once it's cracked. It ends when all are found or the swings run out.
- **MINI-10** Chop Chop: tap the left or right half to chop from that side. A branch already there, or one that drops onto the player, ends the round. A log takes
  `chopsPerLog` chops. `hives` of the logs shake a beehive loose: tap it as it falls. The clock starts with the first chop. There's always a side that's safe.
- **MINI-11** Easygoing, and the same for everyone. Most players should get about 9 in 10 of what there is.
  *How:* robots that make people's mistakes play each game in `mini-games-rules.test.ts`; tune the numbers there.

## The screen

- **MINI-12** A game fills the screen (`FullScreen.tsx`). It says how to play and the best score, and waits for Start. The way out, or another app over it, stops it and asks. The end
  shows the score, Play again and Done.
- **MINI-15** Rules (LIBUI-11) is on the game's page and its screen. The game stops while it's open.
- **MINI-13** With Reduce motion nothing shakes, and Tug of War and Chop Chop run at `calmSpeed`. Dig Site has no clock.
- **MINI-14** (device) The games are smooth, holding doesn't select or zoom, and taps count at once.

## Ideas / not now

- Playing them for what fishing, mining and foraging bring: how they began, in beta, until the user moved them here (2026-12-28).
- Working with no connection: not chosen (the user, 2026-12-28).
- Endless rounds that get harder: not chosen (the user, 2026-12-28).
- Don't Blink and Deep Drop, Sweet Spot and Runaway Cart, Basket Case and Sneaky Squirrel: pitched, not chosen.
