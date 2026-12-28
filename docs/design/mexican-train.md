# Mexican Train

Rule prefix: `TRAIN` · Numbers: `balance.train` · Code: `frontend/src/train/game.ts` (the rules), `components/train/` (`TrainScreen.tsx`, and `Domino.tsx`, which draws the
dots on a blank domino) · Pictures: `TRAIN_PICTURES`, written by `make-mexican-train.py`

Dominoes on trains, in a [room](rooms.md) (free, for nothing: ROOM-2). The rules are from the user's rules file, and one round, one domino on the first turn, the random
double, starting the Mexican Train right away and the double-blank are their choices (2026-12-28). What those left open is Claude's, approved by the user.

## A game

- **TRAIN-1** Mexican Train is for 2 to 8 in a room, villagers included (free, for nothing: ROOM-2). A game is one round.
- **TRAIN-2** It's played with a double-12 set, 91 dominoes. A random double goes in the center, then 2 to 4 players get 15 dominoes each, 5 or 6 get 12, and 7 or 8
  get 10. The rest are the boneyard.
- **TRAIN-3** Each player picks a fruit, the same eight as in Peachy Cart, which drives their train.
- **TRAIN-4** Who goes first is random, and turns go clockwise.

## Trains

- **TRAIN-5** Everyone has their own train, and there is one Mexican Train for all, which anyone can start from their first turn on. Each train starts from the
  center's number, and each domino matches the end before it.
- **TRAIN-6** You can play on your own train, the Mexican Train, and any player's train that is open.

## A turn

- **TRAIN-7** A turn is one domino, the first turn too. If you have one that fits, you have to play.
- **TRAIN-8** With none that fits, you draw one. If it fits you play it, and choose where. If not, or the boneyard is empty, your train opens and your turn ends.
- **TRAIN-9** Your train closes again when you play on it.
- **TRAIN-10** A turn has `balance.train.turnSeconds`. When it runs out, your train opens and the turn passes, with nothing drawn.

## Doubles

- **TRAIN-11** After a double you play again, and have to cover it. If you can't, you draw one; if that doesn't cover it either, your train opens and your turn ends.
- **TRAIN-12** Until it's covered, everyone in turn has to cover it and can play nowhere else, even when it's on somebody's closed train.
- **TRAIN-13** A double nobody can ever cover, because every domino with its number is on the table, counts as covered.
  *Why:* otherwise the game would be stuck until everyone had drawn the whole boneyard. By simulation it comes up in up to 1 game in 10.

## The end

- **TRAIN-14** Whoever plays their last domino wins at once, on a double too.
- **TRAIN-15** When the boneyard is empty and nobody can play, the game ends, and the fewest dots left wins. Equal dots share the place. A domino that only fits a closed train keeps
  it going, because whoever can't play opens theirs.
- **TRAIN-16** Everyone else is ranked by the dots they have left. Double-blank counts 0, and never ties with whoever went out.
- **TRAIN-17** When someone leaves, their dominoes are shuffled into the boneyard and their train stays, open to everyone. With one player left, they win.

## What's hidden

- **TRAIN-18** Nobody sees another's dominoes or the boneyard, watchers included (ROOM-26). Everyone sees how many each player has left. At the end all are shown.

## Villagers

- **TRAIN-19** All villagers are easy to beat: they play the domino with the most dots that fits, plan nothing, and only know their own.

## The screen

- **TRAIN-20** Every train is a row: its fruit, its player's name and how many dominoes they have left, its newest dominoes, and the end to match. Yours is first, then the
  Mexican Train. An open one's signal is up and green, a closed one's level and red. A tap on a row shows the whole train.
- **TRAIN-21** Your dominoes are along the bottom, with the ones that fit raised. Tap one and the trains it fits light up; tap a train to play it there.
- **TRAIN-22** While a double waits, its row says "Cover the double".
- **TRAIN-23** With Reduce motion dominoes don't slide.
- **TRAIN-24** (device) With 8 players all nine trains and your dominoes fit on an iPhone 16e, and the dots are easy to tell apart.

## Ideas / not now

- Several rounds with a running score, from the double-12 down: the user chose one round. By simulation (2,000 games each, simple play) a round is about 115 turns with 2
  players and 75 to 83 with 3 to 8, and nobody goes out in 28% of games with 2, 10% with 3 and 4% or fewer with more.
- Laying as many as fit on the first turn: offered, not chosen.
