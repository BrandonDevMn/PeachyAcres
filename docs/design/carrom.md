# Carrom

Rule prefix: `CARROM` · Numbers: `balance.carrom` · Code: `frontend/src/carrom/` (`physics.ts`, `game.ts`), `components/carrom/CarromScreen.tsx`; what it shares
with Golf is `rooms/physics.ts` · Pictures: `CARROM_PICTURES`, written by `make-table-games.py`

Flick a striker to knock pieces into the corner pockets, in a [room](rooms.md) (free, for nothing: ROOM-2). The classic rules, from the user's rules
file (2026-12-28). What it left open is Claude's, approved by the user.

## A game

- **CARROM-1** Carrom is 1 v 1 or 2 v 2. With three in the room one watches; with four or more the host picks which, and who plays (ROOM-24).
- **CARROM-2** Each player picks a striker. There are two of each color, and the same color is the same team. In 1 v 1 there's one of each. The striker's
  color says nothing about the pieces' (CARROM-16).
- **CARROM-3** Players sit on their own side of the board, 1 v 1 and partners across from each other. Turns go counterclockwise. Who breaks is random.
- **CARROM-4** There are 9 white pieces, 9 black and the red queen, in the middle, with the queen at the center.
- **CARROM-16** The side that breaks has white, the other black. Partners share a color. The screen always shows which is yours.
- **CARROM-5** A game is one board. The first side with all 9 of its pieces in wins, once the queen is covered, whoever covered her. There are no points.
- **CARROM-6** On your turn, slide the striker along your line, then drag back and let go to shoot: it goes the opposite way, harder the longer the drag (as
  in Golf, GOLF-5). It can't be put on top of a piece. An arrow shows the direction and power, and everyone sees both the sliding and the aim.
- **CARROM-7** Sinking a piece of your own color gives the same player another shot, with a new clock. Sinking nothing, or only the other side's,
  ends the turn. The other side's pieces stay in and count for them.
- **CARROM-17** The queen can be sunk by a side with a piece of its own in already, or that sinks one on the same shot. She has to be covered: a piece of that
  side's color on the same shot, or on the same player's next one, which they get for sinking her. Covered, she stays in for good.
- **CARROM-18** The queen goes back to the middle when she was sunk with no piece of that side's in, when the next shot doesn't cover her, on a foul, when the
  clock runs out, and when the player who has to cover her leaves. The turn passes, unless that shot sank a piece of the player's own with no foul.
- **CARROM-19** A side that sinks its own last piece before the queen is covered loses. On the shot that covers her, it wins.
- **CARROM-20** Sinking the other side's last piece makes them win if the queen is covered. If she isn't, whoever sank it loses. When a shot sinks both sides'
  last pieces with the queen covered, the shooter's side wins.
- **CARROM-8** Sinking the striker is a foul: the turn ends, the shooter's own pieces sunk on that shot come back to the middle, and one more of their side's
  that was in before. With none in, the side owes one: the next it sinks comes back, and still earns another shot. The other side's pieces stay in.
- **CARROM-9** A shot has `balance.carrom.turnSeconds`. When it runs out the turn passes, with no piece lost.
- **CARROM-10** When someone leaves in 2 v 2, their partner takes their turns too, from their own side. When a side has nobody left, the other wins.

## Villagers

- **CARROM-13** All villagers are easy to beat: they try a few shots at their own color, take the best, and their aim is well off. They take
  `balance.rooms.villagerSeconds`.

## The screen and the shot

- **CARROM-11** Every player sees the board from their own side. Whoever watches sees it from the first player's.
- **CARROM-12** A shot is worked out as in Golf (GOLF-13): the phone that shoots sends the aim and how everything ended, and the others end up the same.
- **CARROM-14** With Reduce motion a sunk piece just goes, instead of shrinking into the pocket.
- **CARROM-15** (device) Pieces move smoothly, and sliding or dragging never selects, zooms or scrolls.
- The board's pockets, frame and lines are numbers in `physics.ts`, measured from the user's picture: a new board picture needs them measured again.

## Ideas / not now

- Points for the pieces the other side has left, and matches of several boards: the user chose one board (2026-12-28).
