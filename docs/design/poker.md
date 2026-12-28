# Poker

Rule prefix: `POKER` · Numbers: `balance.poker` · Code: `frontend/src/poker/` (`hands.ts` which hand wins, `game.ts` the betting), `components/poker/PokerScreen.tsx`
· Pictures: `POKER_PICTURES`, written by `make-table-games.py`, and the game's [cards](../ux/cards.md)

Texas Hold'em in a [room](rooms.md) (free, for nothing: ROOM-2). Chips are only for the game. The user's choice (2026-12-26) unless it says otherwise.

## A game

- **POKER-1** Texas Hold'em for 2 to 8. Everyone picks a chip color and starts with `balance.poker.chips` chips. The last one with chips wins.
- **POKER-2** Each hand: two cards each, then a flop of three, a turn and a river, with a round of betting before the flop and after each. The best five of the
  seven cards win.
- **POKER-3** The dealer moves along by one each hand, and the two after them pay the small and the big blind. With two left, the dealer pays the small one and
  goes first before the flop.
- **POKER-4** The blinds start at 1 and 2 and go up every `balance.poker.handsPerLevel` hands, as `balance.poker.blinds` says. The last ones stay. The page shows them.
  *Why:* the user wants a game of about 15 minutes. By simulation (60 games each, 5 seconds a turn for a person): one person against 1 to 7
  villagers takes 9 to 14 minutes, four people 21 or 22, eight people about 33.
- **POKER-5** On your turn: Fold, Check or Call, and Raise, up to everything you have. A raise is at least as big as the last one, and at least the big blind,
  unless it's all your chips. Raise has buttons for the smallest, half the pot, the pot and all in, and a slider.
- **POKER-6** Someone all in can win only as much from each player as they put in: the rest is a side pot for the others. Equal hands split a pot, and an odd chip
  goes to the first of them after the dealer.
- **POKER-7** When everyone else folds, the last one takes the pot and shows nothing. Otherwise everyone still in shows their cards, and the table says who won
  with what ("Two pair"). When nobody can bet any more, those cards turn over at once and the rest of the table is dealt.
  A hand's end stays up for `foldedSeconds`, or `shownSeconds` and `dealSeconds` for each round still to come. When the blinds alone leave nobody
  anything to say, that hand is played and shown too.
- **POKER-8** A turn has `balance.poker.turnSeconds`. When it runs out, the player checks if they can, and folds if not.
- **POKER-9** Someone out of chips watches the rest of the game. When someone leaves, they fold and their chips are gone.

## What's hidden

- **POKER-12** Nobody sees another's cards before the showdown, watchers included (ROOM-26).
- **POKER-14** The deck is shuffled fairly by the host's phone for every hand.

## Villagers

- **POKER-13** All villagers are easy to beat: they call too much, seldom bluff, and only know their own cards. They take `balance.rooms.villagerSeconds`.
- **POKER-10** Once every person is out, the villagers finish the game at once, unseen (as in Golf, GOLF-16). The hand that put the last one out is shown first.

## The screen

- **POKER-11** Under your cards it says what they make with the table's, from the first two cards on and as each new one comes: "High card", "Pair", "Two pair" and so on, the
  same names as at the showdown (POKER-7). There's no other help: no advice and no chances. Shelf Help's Poker page lists which hand beats which.
- **POKER-17** Only you see your hand's name before the showdown. Someone who folded, is out or watches has none.
- **POKER-15** The cards are the game's own (CARDS). With Reduce motion cards and chips don't fly.
- **POKER-16** (device) With 8 players everything fits on an iPhone 16e, and nothing is under the clock.

## Ideas / not now

- Advice from Lola: offered, not chosen (the user, 2026-12-26).
