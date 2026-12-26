# Carrom

Rule prefix: `CARROM` · Numbers: `balance.carrom` · Code: `frontend/src/carrom/` (`physics.ts`, `game.ts`), `components/carrom/CarromScreen.tsx`; what it shares
with Golf is `rooms/physics.ts` · Pictures: `CARROM_PICTURES`, written by `make-table-games.py`

Flick a striker to knock pieces into the corner pockets, in a [room](rooms.md) (free, for nothing: ROOM-2). The user's choice (2026-12-26), from a recording
of Freestyle carrom, unless it says otherwise.

## A game

- **CARROM-1** Carrom is 1 v 1 or 2 v 2. With three in the room one watches; with four or more the host picks which, and who plays (ROOM-24).
- **CARROM-2** Each player picks a striker. There are two of each color, and the same color is the same team. In 1 v 1 there's one of each.
- **CARROM-3** Players sit on their own side of the board, 1 v 1 and partners across from each other. Turns go around the board. Who starts is random.
- **CARROM-4** There are 9 white pieces, 9 black and the red queen, in a ring in the middle. Anyone can sink any of them: `balance.carrom.points` for each.
- **CARROM-5** The first side to `balance.carrom.goal` points wins. Partners share a score. If the board is empty before that, the higher score wins, and a tie is shared.
- **CARROM-6** On your turn, slide the striker along your line, then drag back and let go to shoot: it goes the opposite way, harder the longer the drag (as
  in Golf, GOLF-5). It can't be put on top of a piece. An arrow shows the direction and power, and everyone sees both the sliding and the aim.
- **CARROM-7** Sinking a piece gives the same player another shot, with a new clock. Sinking nothing ends the turn.
- **CARROM-8** Sinking the striker is a foul: the turn ends, the side loses `balance.carrom.foul` points, never below 0, and what was sunk on that shot goes back to
  the middle and doesn't count.
- **CARROM-9** A shot has `balance.carrom.turnSeconds`. When it runs out the turn passes, with nothing lost.
- **CARROM-10** When someone leaves in 2 v 2, their partner takes their turns too, from their own side. When a side has nobody left, the other wins.

## Villagers

- **CARROM-13** All villagers are easy to beat: they try a few shots, take the best, and their aim is well off. They take `balance.rooms.villagerSeconds`.

## The screen and the shot

- **CARROM-11** Every player sees the board from their own side. Whoever watches sees it from the first player's.
- **CARROM-12** A shot is worked out as in Golf (GOLF-13): the phone that shoots sends the aim and how everything ended, and the others end up the same.
- **CARROM-14** With Reduce motion a sunk piece just goes, instead of shrinking into the pocket.
- **CARROM-15** (device) Pieces move smoothly, and sliding or dragging never selects, zooms or scrolls.
- The board's pockets, frame and lines are numbers in `physics.ts`, measured from the user's picture: a new board picture needs them measured again.

## Ideas / not now

- Classic rules, where each side has a color: offered, not chosen (the user, 2026-12-26).
