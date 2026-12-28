# 199 Classic carrom rules

**Status:** Approved (Draft → Approved → deleted when built; git keeps it)
**Touches:** `docs/design/carrom.md`, `balance.carrom`, the library's Carrom page. No server change, no migration.

## Goal

Carrom follows the rules file the user sent (2026-12-28): each side has a color, the queen has to be covered, and clearing your color wins. The points go.

## Rules

- **CARROM-2** (changed) Each player picks a striker. There are two of each color, and the same color is the same team. In 1 v 1 there's one of each. The striker's
  color says nothing about the pieces' (CARROM-16).
- **CARROM-3** (changed) Players sit on their own side of the board, 1 v 1 and partners across from each other. Turns go counterclockwise. Who breaks is random.
- **CARROM-4** (changed) There are 9 white pieces, 9 black and the red queen, in the middle, with the queen at the center.
- **CARROM-16** (new) The side that breaks has white, the other black. Partners share a color. The screen always shows which is yours.
- **CARROM-5** (changed) A game is one board. The first side with all 9 of its pieces in wins, once the queen is covered, whoever covered her. There are no points.
- **CARROM-7** (changed) Sinking a piece of your own color gives the same player another shot, with a new clock. Sinking nothing, or only the other side's,
  ends the turn. The other side's pieces stay in and count for them.
- **CARROM-17** (new) The queen can be sunk by a side with a piece of its own in already, or that sinks one on the same shot. She has to be covered: a piece of that
  side's color on the same shot, or on the same player's next one, which they get for sinking her. Covered, she stays in for good.
- **CARROM-18** (new) The queen goes back to the middle when she was sunk with no piece of that side's in, when the next shot doesn't cover her, on a foul, when the
  clock runs out, and when the player who has to cover her leaves. The turn passes, unless that shot sank a piece of the player's own with no foul.
- **CARROM-19** (new) A side that sinks its own last piece before the queen is covered loses. On the shot that covers her, it wins.
- **CARROM-20** (new) Sinking the other side's last piece makes them win if the queen is covered. If she isn't, whoever sank it loses. When a shot sinks both sides'
  last pieces with the queen covered, the shooter's side wins.
- **CARROM-8** (changed) Sinking the striker is a foul: the turn ends, the shooter's own pieces sunk on that shot come back to the middle, and one more of their side's
  that was in before. With none in, the side owes one: the next it sinks comes back, and still earns another shot. The other side's pieces stay in.
- **CARROM-9** (changed) A shot has `balance.carrom.turnSeconds`. When it runs out the turn passes, with no piece lost.
- **CARROM-13** (changed) All villagers are easy to beat: they try a few shots at their own color, take the best, and their aim is well off. They take
  `balance.rooms.villagerSeconds`.

"Classic rules … offered, not chosen" leaves Ideas.

## Numbers

`points`, `goal` and `foul` go (the user's rules have none). `pieces: 9` and `penalty: 1` are the user's.

## Tech notes

- From the file, not built because they can't happen here: a wrong striker placement, pushing, touching pieces by hand, a piece leaving the board. Match scoring
  isn't built: the user chose one board.
- Phones in a room are always on the same version (ROOM-12), so the play's shape can change freely.
- The score boxes show each side's color, pieces left, and the queen once covered; the corner list of points goes.

## Acceptance

Simulated games end, and how long they take against villagers is reported. On the phone: a whole game against a villager (CARROM-15).

## Open questions

None, once the user approves CARROM-2, CARROM-18 and CARROM-20, which are Claude's reading where the file is silent.
