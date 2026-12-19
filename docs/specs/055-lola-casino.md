# 055 Lola McLucky's casino

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

## Goal

A new townsperson, **Lola McLucky** (the user's character, art and words, 2026-12-19), runs a
small casino in Peachyville with two games: Slots and Blackjack. Designed with the user one
question at a time; the user said to start the work when the art arrived.

## Lola (the user's words, verbatim)

- **Bio:** Lola McLucky runs Peachyville's pocket-sized casino, where the lamps are warm, the cards
  are clean, and nobody is allowed to glare at the dice. She remembers every neighbor's favorite
  snack but routinely forgets where she put the key to the till. Lola claims luck is just good
  manners with sparkles on it. Secretly, she turns every chair one inch clockwise before opening
  because she is convinced the building prefers it that way.
- **Town line:** "Runs the cozy casino".
- **Greetings:** "Come in! Luck wiped its feet." · "Warm seat, fresh deck?" · "Feeling lucky—or just
  cozy?"
- **Slots win:** "Three Gold! The reels approve." · "Jingle, jangle—nicely done!" · "A tiny jackpot
  for a big grin!"
- **Slots lose:** "The reels are feeling bashful." · "Close! Even the cherries winced." · "No
  prize, but excellent spinning."
- **Blackjack win:** "Clean hand! Three Gold for you." · "Twenty-one-ish perfection!" · "You
  outfoxed the deck politely."
- **Blackjack lose:** "Dealer wins. Tea still likes you." · "The cards had other plans." · "A brave
  hand, gently defeated."
- **Bust:** "Over twenty-one—whoops-a-daisy!" · "Bust! That hand got ambitious."
- **Broke:** "You'll need 2 Gold, sugar." · **Tired:** "Rest up—games need 5 energy."

## Rules

1. **Cost:** each play (a spin, or a Blackjack hand) costs **2 Gold and 5 energy**, taken together
   when it starts. Without 2 Gold or 5 energy it's refused and nothing is taken.
2. **Payout:** a win pays back **3 Gold** (150% of the bet). A loss pays nothing. No XP, no skill.
3. **Slots:** three reels. A d100 of **51 or more wins** (50%), and the reels show three of a kind;
   otherwise the reels show a mix that is never three of a kind. The pictures are existing
   items: strawberry, peach, pumpkin, trout and egg (any of them, equally likely).
4. **Blackjack:** one 52-card deck, shuffled for each hand. You get two cards, the dealer two (one
   face down). Cards 2–10 count their number, J/Q/K count 10, an ace 11 or 1.
   - **Hit** takes a card; over 21 is a **bust** and loses at once. **Stand** ends your turn.
   - Reaching 21 (two cards from the deal, or by hitting) stands at once. (Claude's call.)
   - The dealer then turns the hidden card and draws until 17 or more, and stands.
   - The dealer busting, or your total being higher, **wins**. **Ties lose** (the user's rule).
   - One hand at a time; a hand left open (a reload, leaving the page) is still there to finish.
5. **Where:** Peachyville gets a Lola tile. Her page greets you and lists Slots and Blackjack;
   each opens its own page. Back goes Slots/Blackjack → Lola → Peachyville.

## Data

- New table `blackjack_hands` (migration 0019, add-only): `id`, `farm_id`, `deck` (JSON, the cards
  left), `player` and `dealer` (JSON cards), `status` (`active`, `won`, `lost`, `bust`), `turn`,
  `created_at`. At most one `active` hand per farm (unique partial index).

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| POST | `/api/v1/me/casino/spins` | | 201 `{ reels, win, goldWon, items, stats }` | 409 `no_gold`, `too_tired` |
| GET | `/api/v1/me/casino/blackjack` | | 200 `{ hand }` (null if none open) | |
| POST | `/api/v1/me/casino/blackjack` | | 201 `{ hand, items, stats }` | 409 `no_gold`, `too_tired`, `hand_open` |
| POST | `/api/v1/me/casino/blackjack/moves` | `{ handId, turn, action: "hit" \| "stand" }` | 200 `{ hand, items }` | 404, 409 `stale_turn`, `hand_over` |

A hand as sent: `{ id, turn, status, player: Card[], dealer: Card[], playerTotal, dealerTotal,
goldWon }`. While the hand is open the dealer's second card is hidden (`null`) and the dealer
total counts only the first. A card is `{ rank: "A" | "2"…"10" | "J" | "Q" | "K", suit: "hearts" |
"diamonds" | "clubs" | "spades" }`.

## UI

- **Peachyville:** a Lola McLucky tile (her portrait, "Runs the cozy casino").
- **Lola's page:** a greeting, then rows for Slots and Blackjack ("2 Gold · 5 energy").
- **Slots:** three reel boxes, a Spin button; after a spin, Lola's win or lose line and a toast for
  the Gold.
- **Blackjack:** the dealer's cards and total, your cards and total, Hit and Stand (Deal to
  start); at the end Lola's win, lose or bust line and Deal again.
- Without 2 Gold or 5 energy the button is greyed out with Lola's broke or tired line.
- Cards are drawn by the app (rank and suit on a white card), so they need no art.

## Edge cases

- Two taps at once: the cost and the hand start in one guarded batch; a move only acts on the turn
  it saw; the payout is paid once (the status changes from `active` in the same batch).
- Deleting the character removes their hands.
- "Close! Even the cherries winced." mentions cherries, which aren't a reel picture; kept as the
  user wrote it.

## Acceptance criteria

- [x] AC-1: A spin or a hand costs 2 Gold and 5 energy; refused without either, nothing taken.
- [x] AC-2: Slots win on a d100 of 51+ with three of a kind (pays 3); a loss never shows three.
- [x] AC-3: Blackjack deals, hits, busts, stands; the dealer draws to 17; higher wins, ties lose;
      a win pays 3 once.
- [x] AC-4: An open hand survives a reload; only one at a time.
- [x] AC-5: Peachyville shows Lola; her page, Slots and Blackjack use her words verbatim.

## Notes from building

- The user sent the zip (CHARACTER.md and four pictures) and said to start; the questions above
  were answered one at a time first.
- Art: `person-lola`, `menu-casino`, `menu-slots`, `menu-blackjack`, magenta removed by flood fill
  plus the enclosed bits and a faint fringe.
- Server: `game/casino.ts` (spins, deck, totals, dealer), `routes/casino.ts`. Migration
  `0019_blackjack.sql` adds `blackjack_hands` and `characters.casino_mark` (the batch mark that
  keeps a play's cost and payout together). A move carries its own mark on the hand, so a win
  pays once.
- App: `CasinoScreens.tsx` (Lola, Slots, Blackjack), `casino.ts` (her words).
- Tests: `backend/tests/game/casino.test.ts`, `backend/tests/routes/casino.test.ts`,
  `frontend/tests/lola-casino.test.tsx`.

## Open questions

None.
