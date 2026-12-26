# Town: Peachyville and its shops

Rule prefix: `TOWN` · Numbers: `balance.shops` · Code: `backend/src/game/merchants.ts`,
`routes/merchant.ts`, `routes/clothier.ts` (Taylor's), `frontend/src/merchants.ts` (each townsperson's words, verbatim), `carpenter.ts` (Walter's), `taylor.ts`,
`frontend/src/components/MerchantScreen.tsx`, `TaylorScreen.tsx`, `TownPage.tsx` · Screens:
[ux/town-screens.md](../ux/town-screens.md)

Peachyville is the town down the road: the people who buy what you gather and grow, and give you
your first tools. Prices live only on the server.

## The town

- **TOWN-1** The launcher's Town section (SHELL-14) lists, in this order, each opening its own page:

  | Place | What it is (its tile's label) | Person |
  | ----- | ----------- | ------ |
  | Off the Hook | Fishmonger | Gill Netter |
  | Rock Bottom | Rocks & jewels | Rocky Rhodes |
  | Seed You Later | Seeds & crops | Petunia Potts |
  | Bone to Pick | Monster hunter | Marnie Trinkett |
  | All Together Now | Community center | Bonnie Fyde |
  | Nailed It | Carpenter | Walter Wall |
  | Brewitched | Wizard's Workshop | Brewce Charmwell |
  | The Moo-tique | Farm animals | Daisy Grazer |
  | Seams Right | Clothier | Taylor Hemmings |
  | The Lucky Peach | Casino | Lola Stakes |
  | Join the Club | Guild hall | Buddy Upp |
  | Shelf Help | Library | Paige Turner |
  | News Board (NEWS-1) | Jobs & updates | |

  A tile shows what the place is, so new players find their way; the News Board shows its name. Page titles name the place; messages name the person ("From Bonnie Fyde").
- **TOWN-2** The shops:

  | Person | What they do | Buys (`balance.shops.buys.<id>`) | Gives or sells |
  | ------ | ------------ | -------------------------------- | -------------- |
  | Gill Netter | Buys anything with fins | `gill`: fish | Wooden Fishing pole (starter); an Iron one |
  | Rocky Rhodes | Buys stone and jewels | `rocky`: stone, coal, ores, uncut jewels and Diamonds | Wooden Pickaxe (starter); an Iron one |
  | Petunia Potts | Sells seeds, buys crops | `petunia`: crops | Wooden Watering can (starter); an Iron one; the seeds that can be planted this season at `seedPrice` (none in Winter) |
  | Walter Wall | Builds barns, buys wood | `walter`: wood, discoveries | Wooden Axe (starter); an Iron one; builds the workbench (CRAFT), the kitchen (COOK), smelters (SMELT), creameries (CREAM), barns, coops (ANIMAL), kennels (DOG), the aquarium (AQUA) and the bonfire (FIRE) |
  | Marnie Trinkett | Buys battle keepsakes | `marnie`: monsters' and bosses' drops | Wooden Sword (starter); an Iron one |
  | Daisy Grazer | Animals (ANIMAL) | `daisy`: milk, eggs, Mayonnaise, Cheese | Wooden Milk pail (starter); an Iron one; feed at `feedPrice`; cows and chickens (ANIMAL) |

  Brewce Charmwell isn't a shop like these: he sells alchemy stands (ALCH) and the magic table (MAGIC), and buys nothing. So he posts no
  jobs and has no hearts (NEWS), and isn't in Relationships.

  Nor is Taylor Hemmings: Taylor sells clothes (TOWN-8), buys nothing, posts no jobs and has no hearts.

  Nobody buys clothes, tools, seeds, feed, Sand, Glass, ingots, food, anything for alchemy and magic, or cut jewels, Diamonds included (GATHER-11).

## Selling

- **TOWN-3** A sale is N (1 or more) of one item the person buys, which the player has at least N
  of. The server takes the N and adds N × their price in Peachies in one write: two sales at once
  never sell more than the player has (all its statements share the "has at least N" check). Refusals: an item they don't buy, 400 `not_for_sale`; too
  few, 409 `not_enough`. Selling costs no energy and doesn't move time.

## Buying

- **TOWN-4** A starter tool is free and only for a player who has no tool of its kind, in any tier:
  another is 409
  `already_have` ("You already have one."); something this person doesn't sell is 400
  `not_for_sale`. Two requests at once never give two (one statement).
- **TOWN-5** Priced things (seeds, feed) are bought 1 to `balance.shops.maxPurchase` at a time; the
  Peachies are taken in the same write (409 `not_enough_gold` if short). Only what they stock this
  month can be bought (Petunia's seeds follow the season).
- **TOWN-7** Besides the free Wooden one, a shop sells its tool in Iron only, for `balance.shops.toolPrices`, and Swords and
  Milk pails for `balance.shops.smallToolPrices`. Every other tier is only made (CRAFT-3). It's on
  sale from the start, to anyone with the Peachies. A player can buy any
  number of them, one at a time, each at full durability (SKILL-11). The Peachies and the tool move in one write, so two requests at once
  never charge twice. Older tools stay in the Bag.
  *Why Iron, and dear:* a shortcut past Stone and Copper worth saving for (the user's choice, 2026-12-23).

- **TOWN-8** Taylor sells every piece of clothing in the Core set (AVATAR-26), all year, for `balance.shops.clothesPrice` each, one at a time, in the
  Wardrobe's five sections. A piece the player has says how many, and can be bought again, to give away. The Peachies and the piece move in one
  write (409 `not_enough_gold` if short; 400 `not_for_sale` for anything else).
  *Why one price:* the user's choice over prices by piece and over rarities (2026-12-26).
- **TOWN-9** Clothes come in sets, like fish (FISH-9), in `CLOTHES_SETS`. Core is for sale all year; a season's set only in that season of the player's own
  calendar (TIME-2), every year. There is only Core now. The Jack-o'-lantern is in no set, so it can't be found.

## What they say (`frontend/src/merchants.ts`)

- **TOWN-6** Each visit opens with one of the person's greetings, at random. After a sale they say
  their catchphrase, in the toast (BAG-10); after a starter or a better tool, their thanks line. With nothing they buy, their Sell page says their empty line.
  Petunia has her own Winter line. Talk (TOWNUI-8) goes through the greetings, and Petunia's Winter
  line with them in Winter. The bios are `TOWN_BIOS` (`menus.ts`). All words are the user's, verbatim,
  except four of Walter's that state plain facts until the user writes them (`WALTER_WALL`,
  `WORKBENCH_BUILT`) and two the user left to Claude (`KITCHEN_BUILT`, `SMELTER_BUILT`), and `CREAMERY_BUILT`, `AQUARIUM_BUILT` and `BONFIRE_BUILT`, the same plain fact. When nothing can be built, Walter opens with his "few planks short" line. Brewce's words (`brewce.ts`) are the user's; he opens with his line about coin only when
  it's Peachies that are short for everything he has left to sell. Taylor's (`taylor.ts`) are the user's too: one after a sale, one after buying a piece they already had, one when
  Buy is tapped with too few Peachies, and two that open the visit in place of a greeting: owning the whole Core set (also said on buying the last piece),
  or else wearing something from the shop, starter clothes not counted.
  *Why not counted:* everyone would hear it on their first visit.

## Ideas / not now

- A Fall set with the Jack-o'-lantern in it, and sets for the other seasons.
