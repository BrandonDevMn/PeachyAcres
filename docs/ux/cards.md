# Playing cards

Rule prefix: `CARDS` · Code: `frontend/src/components/PlayingCard.tsx`, `cards.ts`, `.playing-card` in `index.css` · Pictures:
`public/cards/` (made by `scripts/make-cards.py`)

The one deck that [Solitaire](solitaire.md), [Blackjack](../design/casino.md) and [Poker](../design/poker.md) use.

- **CARDS-1** The suits are the classic four, all the same size: hearts and diamonds in red, clubs and spades dark. Hints and VoiceOver use those names ("7 of
  hearts").
  *Why:* covered cards show only their corner, and everyone knows these at a glance (the user's choice, 2026-12-24).
- **CARDS-2** A card is always 5 wide to 7 tall and fills the width it's given; its rank and suits are a share of that width. It never gets thinner.
  *Why:* a fixed height made cards look squeezed on an iPhone 16e (the user, 2026-12-24).
- **CARDS-3** The rank is top left and the suit's symbol top right, so both show when the card is covered. Below them is the suit's farm animal:
  dogs for hearts, hens for diamonds, pigs for clubs and cows for spades (the user's choice, 2026-12-24). Aces, jacks, queens and kings have the user's paintings of it, the other
  cards its solid head. The back is the user's peach, which a catch's card has too (FISHUI-2).
- **CARDS-4** Every card picture loads with the game's others and is kept for playing with no connection (OFF-7).

## Ideas / not now

- The animals as the suits themselves, in the corner too: tried, then not chosen (the user, 2026-12-24).
- Art on all 52 cards, townspeople or farmers as the face cards: not chosen (the user, 2026-12-24).
