# Casino: Lola Stakes

Rule prefix: `CASINO` · Numbers: `balance.casino` · Code: `backend/src/game/casino.ts`,
`routes/casino.ts`, `frontend/src/casino.ts` (Lola's words, verbatim),
`components/CasinoScreens.tsx`

Lola Stakes (the user's character) runs Peachyville's pocket-sized casino: Slots, Blackjack,
[Hay There](hay-there.md), and three free [mini games](mini-games.md). Small stakes, quick plays.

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

- **CASINO-4** One 52-card deck ([the farm's cards](../ux/cards.md)), shuffled for each hand. You get two cards, the dealer two (one face
  down). 2 to 10 count their number, J, Q and K count 10, an ace 11 or 1.
- **CASINO-5** Hit takes a card; over 21 is a bust and loses at once. Stand ends your turn. Reaching
  21 (from the deal or by hitting) stands at once. The dealer then shows the hidden card and draws
  until `dealerStandsOn` or more.
- **CASINO-6** The dealer busting, or a higher total than the dealer's, wins. Ties lose (the user's
  rule).
- **CASINO-7** One hand at a time; a hand left open (a reload, leaving the page) is still there to
  finish. The server keeps the deck.

## Screens


- **CASINO-8** Lola's page greets you; its Games tab lists Slots, Blackjack, Hay There, Tug of War, Dig Site and Chop Chop with their cost; each
  opens its own page, with Back to The Lucky Peach. After each spin or hand Lola says one of her
  lines for the result (win, lose, bust).

- **CASINO-20** Her page has a Rooms tab too ([rooms.md](rooms.md)): live games with friends and townspeople, free, unlike her own.

(CASINO-9 to CASINO-19 are retired: solitaire has its own place, [ux/solitaire.md](../ux/solitaire.md).)

## Ideas / not now

- None yet.
