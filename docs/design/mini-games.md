# Mini games

Rule prefix: `MINI` · Numbers: `balance.miniGames` · Code: `backend/src/game/mini-games.ts`, `routes/mini-games.ts`, `shared/mini-games.ts`;
`frontend/src/miniGames/` (each game's rules), `components/miniGames/` (the screens) · In beta (MISC-18)

A game to play for what fishing, mining and foraging bring, in place of tapping a button. The dice are a go's own
([gathering.md](gathering.md), [fishing.md](fishing.md)): the game decides how much of it the player gets to keep.

## A round

- **MINI-1** With Beta features on (MISC-17), Fishing, Mining and Foraging show Play in place of the action button and Auto (ACT-2,
  ACT-15): Tug of War, Dig Site and Chop Chop. A boss's stage is still only the fight (ACT-16).
- **MINI-2** A round is `goesPerRound` goes, or as many as the energy and the tool's uses left allow. Each costs, wears
  and earns XP as a go does (GATHER-3). With too little energy for one, Play opens "Out of energy" (DS-20).
- **MINI-3** As a round starts the server rolls every go by the usual rules, with the same odds as the button (GATHER-4, GATHER-5, FISH-3), and
  spends the energy, wears the tool and gives the XP, all or nothing (GATHER-6). The finds wait for the end. How well someone plays never changes the
  odds. When no go of a round in the mine or the woods finds anything, there's no game: the page says so, as a miss does.
- **MINI-4** The player keeps only the finds they earned in the game. A go failed is like a miss: its energy, wear and XP stand, and it brings nothing.
  *Why:* the user's choice (2026-12-26): a round can be failed, but what was earned before that is kept.
- **MINI-5** When the round ends the phone says which finds were earned. The server believes it, but gives only finds it rolled for that round, and
  only once; a new round ends the last. Leaving fails the rest. What's been earned is kept on the phone too, so a round the phone closed on is
  finished when one of the three pages next opens.
  *Why:* cheating can win no more than the button gives. An exception to "never trust the client", beside HAY-7 and SOLI-19.
- **MINI-6** A round stays on the stage it started on. A go with at least one find kept is one catch (STAGE-2), until that stage is cleared: a round
  never counts past it, or past a boss (STAGE-10).

## The games

- **MINI-7** Tug of War: each bite is its own fight, one after another; a cast with no bite says so and moves on. Hold to reel, let go when the
  fish pulls. `redSeconds` in the red and the line snaps. The shadow and the fight are the same for every rarity, so rare fish escape no more often
  (FISH-4). Fish landed are cards that turn over at the end (FISHUI-2), and firsts have their pop-up after that (DEX-6).
- **MINI-8** A fish that got away is never named, nor its rarity: "It got away." It isn't in the Fishe-dex (FISH-10). The phone is never told what it was.
  *Why:* the user's choice (2026-12-26): nobody should learn they lost a Mythic.
- **MINI-9** Dig Site: a grid of rock, with a set number of swings. A swing cracks a tile twice and the four beside it once; the third crack opens it.
  Everything one go found lies together under one tile, which glints once it's cracked. What's uncovered when the swings run out is kept.
- **MINI-10** Chop Chop: tap the left or right half to chop from that side. A branch already there, or one that drops onto the player, ends the
  round, and what came before is kept. Every `chopsPerGo` chops bring a go's wood. Its Honey is in a falling beehive: tap it to keep it. The clock
  starts with the first chop. There's always a side that's safe.
- **MINI-11** Easygoing, and the same for everyone: stage, level and tool don't change it. Most players should keep about 9 finds in 10.
  *How:* robots that make people's mistakes play each game in `mini-games-rules.test.ts`; tune the numbers there.

## The screen

- **MINI-12** A game fills the screen (`FullScreen.tsx`). It says how to play and waits for Start. The way out, or another app over it, stops it and
  asks: keep playing, or leave with what's been earned. The end shows what was kept and how many weren't. Then the page has the finds (ACT-4).
- **MINI-13** With Reduce motion nothing shakes, and Tug of War and Chop Chop run at `calmSpeed`. Dig Site has no clock.
- **MINI-14** (device) The games are smooth, holding doesn't select or zoom, and taps count at once.

## Ideas / not now

- A bonus for playing well, or harder games at later stages: not chosen (the user, 2026-12-26).
- Auto beside the games: they take its place (the user, 2026-12-26).
- Don't Blink and Deep Drop for fishing, Sweet Spot and Runaway Cart for mining, Basket Case and Sneaky Squirrel for foraging: pitched, not chosen.
