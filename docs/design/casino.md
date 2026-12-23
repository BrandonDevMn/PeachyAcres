# Casino: Lola Stakes

Rule prefix: `CASINO` · Numbers: `balance.casino` · Code: `backend/src/game/casino.ts`,
`routes/casino.ts`, `frontend/src/casino.ts` (Lola's words, verbatim),
`components/CasinoScreens.tsx`; solitaire: `frontend/src/solitaire.ts`, `components/SolitaireScreen.tsx`

Lola Stakes (the user's character) runs Peachyville's pocket-sized casino with four games: Slots,
Blackjack, Solitaire and [Hay There](hay-there.md). Small stakes, quick plays.

## Playing

- **CASINO-1** Each spin or Blackjack hand costs `balance.casino.playGold` Peachies and
  `playEnergy` energy, taken together when it starts. Without either, it's refused with Lola's
  broke or tired line and nothing is taken. When tired, the page's button opens "Out of energy" (DS-20).
  *Note:* those two lines repeat the numbers; change them together.
- **CASINO-2** A win at either pays back `winGold` Peachies; a loss pays nothing. No XP and no skill.

## Slots

- **CASINO-3** Three reels. A d100 of `slotsWinFrom` or more wins, and the reels show three of a
  kind; otherwise a mix that is never three of a kind. The pictures are strawberry, peach, pumpkin,
  trout and egg, each equally likely.

## Blackjack

- **CASINO-4** One 52-card deck, shuffled for each hand. You get two cards, the dealer two (one face
  down). 2 to 10 count their number, J, Q and K count 10, an ace 11 or 1.
- **CASINO-5** Hit takes a card; over 21 is a bust and loses at once. Stand ends your turn. Reaching
  21 (from the deal or by hitting) stands at once. The dealer then shows the hidden card and draws
  until `dealerStandsOn` or more.
- **CASINO-6** The dealer busting, or a higher total than the dealer's, wins. Ties lose (the user's
  rule).
- **CASINO-7** One hand at a time; a hand left open (a reload, leaving the page) is still there to
  finish. The server keeps the deck.

## Solitaire

- **CASINO-9** A new game costs no Peachies and `balance.casino.solitaireEnergy` energy, taken when it
  starts. A win pays `solitaireWinGold` Peachies. Giving up or losing costs nothing more.
- **CASINO-10** Klondike with one shuffled 52-card deck (CASINO-16): seven columns of 1 to 7 cards, the last
  one face up, and the other 24 in the deck. Columns build down in alternating colours; any face-up
  run moves together; only a king, or a run from one, fills an empty column; a face-down card turns
  over when it's uncovered. Each ace starts a pile in the next free place; piles build by suit from
  ace to king, and a pile's top card can come back down. The deck turns one card at a time and can be gone through without limit. All four
  piles full wins.
- **CASINO-11** Drag a card, with every card on top of it, to where it goes: of the places that take it, it
  goes to the one it covers most; dropped anywhere else it slides back and nothing changes. Or tap a card
  to pick it up (with every card on top of it), then tap where it goes. Tapping
  the same card again sends it to its suit's pile, or puts it down if it can't go there. Undo takes
  back the last move, as many times as you like, until the game is won (CASINO-18).
- **CASINO-12** An unfinished game waits on the phone, each farmer's apart, through leaving the page,
  closing the app and a new name; deleting the farmer forgets it. New game over an unfinished one
  asks first, ends it, and costs the energy again.
- **CASINO-13** The moves stay on the phone. A game makes two calls: one when it starts, one when it's
  won. The server believes the phone about a win, and pays each game it started once; a farm has
  one game open at a time, and starting another ends it. A claim that didn't get through is made
  again when the page next opens.
  *Why the phone is trusted here and in Hay There (HAY-7), and nowhere else:* a call a move would use up the rate limit
  (BE-15), and the user isn't worried about cheating at these stakes (2026-12-22).
- **CASINO-18** Once every card on the table is face up, the game is won, even with cards left in the deck: the rest goes
  up to the piles by itself, one card every `FINISH_STEP_MS` (all at once with Reduce Motion), and then the win is claimed
  as usual. Nothing can be tapped meanwhile. A saved game in that state finishes when it's opened.
  *Why it's fair:* such a game can't be lost. The lowest card not on a pile is in the deck, which has no limit, or at
  the end of its column, since what's on top of a card is always lower.
- **CASINO-19** Hint, between Undo and New game, is free and has no limit. It looks for a way to win from the table as it is
  (up to `HINT_LIMIT` positions) and shows its next move: a blue ring around the cards and the place they go, and words
  ("Move the 7 of spades onto the 8 of hearts."). It never moves a card. When it finds no way: "I can't find a way to win from here. Undo
  a few moves and ask again." Following hints one after another wins the game.
  *How:* it keeps the way it found, so the next hint continues it instead of starting again.
- **CASINO-16** Every game dealt can be won. Before a game is paid for, the phone shuffles fairly and looks
  for one way to win, playing by the same rules; a shuffle it finds none for within `SEARCH_LIMIT`
  positions is thrown away and it shuffles again (`src/solitaireDeal.ts`). Leaving while it looks costs
  nothing. Being winnable doesn't make a game easy, and a wrong move can still lose it.
  *Note:* it also throws away some that could be won but are hard to solve, so deals are slightly kinder
  than a real deck's even among the winnable.

## Screens

- **CASINO-14** Solitaire's page shows The Lucky Peach's banner. Overlapped cards show a strip 28
  points tall with their rank and suit, under the 44 points of FE-11, so that a long column fits; a
  wrong tap costs nothing and can be undone. Results are said plainly ("You won 10 Peachies.").
- **CASINO-15** Solitaire's top row, left to right: the four piles (an "A" where one is free), the last three
  drawn cards fanned out with only the top one playable, and the deck in the right corner under the
  thumb. The columns run from 1 card on the left to 7 on the right. Face-down cards show the user's
  peach card back (`/games/card-back.png`).
- **CASINO-17** A deal that takes longer than `SLOW_DEAL_MS` shows a floating pop-up with Hay There's hen
  flapping and "Finding you a game that can be won…" until the cards are out. It can't be tapped away.
  With Reduce Motion she holds still. Most deals are too quick to see her.

- **CASINO-8** Lola's page greets you; its Games tab lists Slots, Blackjack, Solitaire and Hay There with their cost; each
  opens its own page, with Back to The Lucky Peach. After each spin or hand Lola says one of her
  lines for the result (win, lose, bust).

## Ideas / not now

- Lola's own solitaire lines: when the user writes some.
- Cards gliding by themselves, a full-screen table, a timer, a move count, a score and hints: not chosen
  (the user, 2026-12-22).
- Turning three cards at a time, and only one undo: not chosen (the user, 2026-12-22).
