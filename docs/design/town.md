# Town: Peachyville and its shops

Rule prefix: `TOWN` · Numbers: `balance.shops` · Code: `backend/src/game/merchants.ts`,
`routes/merchant.ts`, `frontend/src/merchants.ts` (each townsperson's words, verbatim),
`frontend/src/components/MerchantScreen.tsx` · Screens:
[ux/town-screens.md](../ux/town-screens.md)

Peachyville is the town down the road: the people who buy what you gather and grow, and give you
your first tools. Prices live only on the server.

## The town

- **TOWN-1** The launcher's Town section (SHELL-14) lists, in this order: Gill McReel, Rocky
  McPebble, Petunia McSprout, Timber McStump, Marnie McKeepsake, Bonnie (the Community Center, COMM), Walter McHammer
  (barns and coops, ANIMAL), Daisy McMoo, Lola McLucky (the casino, CASINO), and the News Board
  (TIME-10). Each opens its own page.
- **TOWN-2** The shops:

  | Person | What they do | Buys (`balance.shops.buys.<id>`) | Gives or sells |
  | ------ | ------------ | -------------------------------- | -------------- |
  | Gill McReel | Buys anything with fins | `gill`: fish | Fishing pole (starter) |
  | Rocky McPebble | Buys stone and jewels | `rocky`: stone, jewels | Pickaxe (starter) |
  | Petunia McSprout | Sells seeds, buys crops | `petunia`: crops | Watering can (starter); this season's seeds at `seedPrice` (none in Winter) |
  | Timber McStump | Buys wood and woodland finds | `timber`: wood, discoveries | Axe (starter) |
  | Marnie McKeepsake | Buys battle keepsakes | `marnie`: drops | Sword (starter) |
  | Daisy McMoo | Animals (ANIMAL) | `daisy`: milk, eggs | Milk pail (starter); feed at `feedPrice`; cows and chickens (ANIMAL) |

  Nobody buys tools, seeds or feed.

## Selling

- **TOWN-3** A sale is N (1 or more) of one item the person buys, which the player has at least N
  of. The server takes the N and adds N × their price in Gold in one write: two sales at once
  never sell more than the player has (all its statements share the "has at least N" check). Refusals: an item they don't buy, 400 `not_for_sale`; too
  few, 409 `not_enough`. Selling costs no energy and doesn't move time.

## Buying

- **TOWN-4** A starter tool is free and only for a player who has none: another is 409
  `already_have` ("You already have one."); something this person doesn't sell is 400
  `not_for_sale`. Two requests at once never give two (one `insert … on conflict do nothing`).
- **TOWN-5** Priced things (seeds, feed) are bought 1 to `balance.shops.maxPurchase` at a time; the
  Gold is taken in the same write (409 `not_enough_gold` if short). Only what they stock this
  month can be bought (Petunia's seeds follow the season).

## What they say (`frontend/src/merchants.ts`)

- **TOWN-6** Each visit opens with one of the person's greetings, at random. After a sale they say
  their catchphrase; after a starter, their thanks line. With nothing they buy, their empty line.
  Petunia has her own Winter line. All words are the user's, verbatim.

## Ideas / not now

- Better tools with prices (since 2026-12-18).
