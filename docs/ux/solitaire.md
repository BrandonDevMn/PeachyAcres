# Solitaire

Rule prefix: `SOLI` · Code: `frontend/src/solitaire.ts` (the rules), `solitaireDeal.ts` (deals and hints),
`components/SolitaireScreen.tsx`, `.card-table` in `index.css` · Pictures: `public/solitaire/` (made by `scripts/make-solitaire.py`)

A card game that has nothing to do with the farm, like [Dice](misc.md).

## The place

- **SOLI-1** Solitaire is a tile in the launcher's Miscellaneous section, after Life Counter, with no Back. A game costs nothing and
  works with no connection (OFF-1). The server hears only of a win (SOLI-17). The old endpoints: [backend.md](../tech/backend.md), Gotchas.
- **SOLI-2** The page has its name but no picture above it, only the solid strip behind the clock.
  *Why:* the table needs the room. It's the only page like that; the others stay alike (the user's choice, 2026-12-24).
- **SOLI-3** The page stays still. The felt runs from one edge of the screen to the other, with no frame, and fills the room between the name
  and the buttons. The seven columns share its width, 6 points in from the edges and 3 apart: on an iPhone 16e a card is 51 by 72 points
  ([CARDS-2](cards.md)). Overlapped cards show a strip 28 points tall with their rank and suit, under the 44 points of FE-11; a wrong tap can
  be undone. In a column that wouldn't fit, strips narrow to 24 points, then its face-down cards give way. Only the smallest phones go under that.
  *Why no frame:* the wood took the width the cards need (the user's choice, 2026-12-24).
- **SOLI-4** The lantern and the cat are painted on the felt, behind the cards: a long column covers them, and no card gives way to them.
- **SOLI-5** Undo, Hint and New game are three buttons with a picture over the word, like the dice (MISC-2). New game asks first ("Start a
  new game? This one ends."), unless no move has been made.
- **SOLI-6** A win says "You won!", then what it paid ("+5 Peachies.") or why not (SOLI-18), and offers "Play again". Wins aren't counted
  (the user's choice, 2026-12-24).
- **SOLI-7** A game from when solitaire was at the casino goes on, and winning it pays like any other. One already won says so and pays nothing.

## What a win pays

Code: `backend/src/routes/solitaire.ts` · Numbers: `balance.solitaire`

- **SOLI-17** Every win pays `balance.solitaire.winGold` Peachies, with no limit and no energy.
  *Why no limit:* the user's choice (2026-12-24), knowing every deal can be won and Hint can lead the way.
- **SOLI-18** Only a win with a connection pays. With none, or in Offline mode, it says "No connection, so no Peachies this time." and nothing is
  kept for later (the user's choice, 2026-12-24). If the server answers but won't pay: "The farm couldn't pay this one."
- **SOLI-19** The phone names each game when it's dealt, and the server remembers the last one it paid each farm (`solitaire_wins`), so a repeated
  call can't pay twice. It believes the phone about the win.

## The game

- **SOLI-8** Klondike with one shuffled 52-card deck (SOLI-12): seven columns of 1 to 7 cards, the last
  one face up, and the other 24 in the deck. Columns build down in alternating colours; any face-up
  run moves together; only a king, or a run from one, fills an empty column; a face-down card turns
  over when it's uncovered. Each ace starts a pile in the next free place; piles build by suit from
  ace to king, and a pile's top card can come back down. The deck turns one card at a time and can be gone through without limit. All four
  piles full wins.
- **SOLI-9** Drag a card, with every card on top of it, to where it goes: of the places that take it, it
  goes to the one it covers most; dropped anywhere else it slides back and nothing changes. Or tap a card
  to pick it up (with every card on top of it), then tap where it goes. Tapping
  the same card again sends it to its suit's pile, or puts it down if it can't go there. Undo takes
  back the last move, as many times as you like, until the game is won (SOLI-14).
- **SOLI-10** An unfinished game waits on the phone, each farmer's apart, through leaving the page,
  closing the app and a new name; deleting the farmer forgets it. New game over it asks first (SOLI-5).
- **SOLI-11** Solitaire's top row, left to right: the four piles (an "A" where one is free), the last three
  drawn cards fanned out with only the top one playable, and the deck in the right corner under the
  thumb. The columns run from 1 card on the left to 7 on the right. Face-down cards show the user's
  peach card back ([CARDS-3](cards.md)).
- **SOLI-12** Every game dealt can be won. Before the cards are out, the phone shuffles fairly and looks
  for one way to win, playing by the same rules; a shuffle it finds none for within `SEARCH_LIMIT`
  positions is thrown away and it shuffles again (`src/solitaireDeal.ts`). Leaving while it looks stops it. Being winnable doesn't make a game easy, and a wrong move can still lose it.
  *Note:* it also throws away some that could be won but are hard to solve, so deals are slightly kinder
  than a real deck's even among the winnable.
- **SOLI-13** A deal that takes longer than `SLOW_DEAL_MS` shows a floating pop-up with Hay There's hen
  flapping and "Finding you a game that can be won…" until the cards are out. It can't be tapped away.
  With Reduce Motion she holds still. Most deals are too quick to see her.
- **SOLI-14** Once every card on the table is face up, the game is won, even with cards left in the deck: the rest goes
  up to the piles by itself, one card every `FINISH_STEP_MS` (all at once with Reduce Motion). Nothing can be tapped meanwhile. A saved game in that state finishes when it's opened.
  *Why it's fair:* such a game can't be lost. The lowest card not on a pile is in the deck, which has no limit, or at
  the end of its column, since what's on top of a card is always lower.
- **SOLI-15** Hint, between Undo and New game, is free and has no limit. It looks for a way to win from the table as it is
  (up to `HINT_LIMIT` positions) and shows its next move: a blue ring around the cards and the place they go, and words
  ("Move the 7 of spades onto the 8 of hearts."). It never moves a card. When it finds no way: "I can't find a way to win from here. Undo
  a few moves and ask again." Following hints one after another wins the game.
  *How:* it keeps the way it found, so the next hint continues it instead of starting again.
- **SOLI-20** While a wrong drop slides back, the next tap or drag already counts.
- **SOLI-16** (device) Dragging follows the finger, and the page never moves with it.

## Ideas / not now

- The painted table's wood frame, whole or thinner at the sides: taken off for wider cards (2026-12-24). It's still in `art/solitaire/table.png`.
- Cards gliding by themselves, a full-screen table, a timer, a move count and a score: not chosen (the user, 2026-12-22).
- Turning three cards at a time, and only one undo: not chosen (the user, 2026-12-22).
- Counting wins, or a streak: not chosen (the user, 2026-12-24).
- A wooden sign with the page's name, from the user's mockup: a plain title like every page instead (2026-12-24).
