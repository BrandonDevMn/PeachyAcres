# Casino: Lola Stakes

Rule prefix: `CASINO` · Numbers: `balance.casino` · Code: `backend/src/game/casino.ts`,
`routes/casino.ts`, `frontend/src/casino.ts` (Lola's words, verbatim),
`components/CasinoScreens.tsx`

Lola Stakes (the user's character) runs Peachyville's pocket-sized casino with two games, Slots and
Blackjack. Small stakes, quick plays.

## Playing

- **CASINO-1** Each play (a spin, or a Blackjack hand) costs `balance.casino.playGold` Gold and
  `playEnergy` energy, taken together when it starts. Without either, it's refused with Lola's
  broke or tired line and nothing is taken.
  *Note:* those two lines repeat the numbers; change them together.
- **CASINO-2** A win pays back `winGold` Gold; a loss pays nothing. No XP and no skill.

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

## Screens

- **CASINO-8** Lola's page greets you; its Games tab lists Slots and Blackjack with their cost; each opens its
  own page. Back goes Slots or Blackjack → The Lucky Peach. After each play Lola says one of her
  lines for the result (win, lose, bust).

## Ideas / not now

- None yet.
