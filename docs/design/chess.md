# Chess

Rule prefix: `CHESS` · Numbers: `balance.chess` · Code: `frontend/src/chess/` (`rules.ts` the pieces, `game.ts` the game), `components/chess/ChessScreen.tsx`
· Pictures: `CHESS_PICTURES`, written by `make-table-games.py`

Played in a [room](rooms.md) (free, for nothing: ROOM-2), against a friend or a villager. The user's choice (2026-12-26) unless it says otherwise.

## A game

- **CHESS-1** Chess is for two; the rest of the room watches (ROOM-24). White moves first. Each player picks White or Black.
- **CHESS-2** The usual rules, all of them: castling, en passant, promotion, check and checkmate. A move that isn't allowed can't be made.
- **CHESS-3** A pawn that reaches the end asks what to become: queen, rook, bishop or knight. It's part of the move, on the same clock.
- **CHESS-4** Each move has `balance.chess.turnSeconds`. When it runs out, that player loses, except that it's a draw when the other side has only a king.
  Someone who lost their connection has the same time.
- **CHESS-5** A game is a draw, at once and by itself, on stalemate, when neither side has the pieces to checkmate, when the same position comes a third
  time, and after 50 moves each with no pawn moved and nothing taken.
- **CHESS-6** Resign is there on your own turn, and asks first. A player who leaves the room, or is kicked, loses. If the host leaves, the room closes (ROOM-10).

## Villagers

- **CHESS-10** All villagers are easy to beat, the user's wish. `balance.chess.villagerRandom` of their moves are anything at all; otherwise they take the
  most they can while giving the least away at once, and see a checkmate in one. They take `balance.rooms.villagerSeconds`.

## The screen

- **CHESS-7** Tap a piece, then a square, or drag it there. The squares it can go to are marked, and so are the last move and a king in check.
- **CHESS-8** Black sees the board from Black's side. Whoever watches sees it from White's.
- **CHESS-9** Beside each player are the pieces they've taken. There's no undo and no hint.
- **CHESS-11** At the end everyone sees who won and why ("Checkmate", "Out of time", "Resigned", "Left") or that it's a draw and why. Then back to the room.
- **CHESS-12** With Reduce motion, pieces go to their square without sliding.
- **CHESS-13** (device) Dragging a piece follows the finger, and never selects, zooms or scrolls.

## Ideas / not now

- A clock for the whole game (10 minutes each), and villagers from easy to good: offered, not chosen (the user, 2026-12-26).
- Offering a draw.
