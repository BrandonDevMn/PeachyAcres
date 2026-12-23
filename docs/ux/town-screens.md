# Town screens

Rule prefix: `TOWNUI` · Code: `frontend/src/components/TownPage.tsx` (the card, the tabs and
Talk), `MerchantScreen.tsx`, `QuantityPicker.tsx` · Game rules: [design/town.md](../design/town.md)

Each place in town is a tile in the launcher's Town section (SHELL-14); each page leads with its person.

(TOWNUI-1 is retired: the townspeople are launcher tiles, SHELL-14.)

## Every place

- **TOWNUI-2** The page's title is the place's name (TOWN-1) and its banner is the inside of the
  place (SHELL-16). Under it, a card: the player's picture on the left facing right, the
  townsperson's on the right facing left, the same size (96 points), each with their name under it,
  and what the townsperson does under theirs. Below both, one full-width speech bubble pointing up
  at the townsperson (TOWN-6). It stays on every tab.
- **TOWNUI-6** Both pictures are mirrored on this card, and only here.
  *Why:* the player pictures are drawn looking left and the townspeople looking right. Gill, Rocky
  and Lola look mostly straight ahead; the user is happy with them mirrored as they are.
- **TOWNUI-7** Under the card, one row of equal tabs, each at least 44 points tall. Every visit opens
  on the first. Changing tab keeps the numbers chosen and what the person last said.

  | Place | Tabs |
  | ----- | ---- |
  | Off the Hook, Rock Bottom, Seed You Later, Bone to Pick | Buy, Sell, Talk |
  | The Moo-tique | Buy (tools and feed, then cows, chickens and Cavaliers), Sell, Talk |
  | All Together Now | Goal (the goal, giving, the leaderboard), Talk |
  | Nailed It | Buy (Axes, then the workbench, barns, coops, kennels), Sell, Talk |
  | The Lucky Peach | Games, Talk |
  | Join the Club | Guilds (yours, join, start), Talk |
  | Shelf Help | Books, Talk |

  The News Board has a banner but no person, so no card; its tabs are NEWS-1.
- **TOWNUI-8** Talk shows the person's bio and a "Talk" button. Each tap puts another of their
  greetings in the bubble, never the one showing. Talking is free: no energy, no time, no server.

## A shop

- **TOWNUI-3** Two tabs: "Buy" (starter tools, then priced things) and "Sell" (what you carry
  that they buy, in Bag order, with "{price} Peachies each"). Each says why when empty ("Nothing for
  sale this season." or the person's empty line).
- **TOWNUI-4** Choosing how many: each priced row has − / number / + and one button with the total
  ("Sell 3 for 15 Peachies", "Buy 4 for 40 Peachies"). The number starts at 1. Selling goes up to what you
  carry, with an "All" shortcut; buying goes up to the server's limit and never past what your Peachies
  pays for. A starter is one button: "Take one (free)", or "You have one" with no button when they have any tier
  of that tool.
  A better tool (TOWN-7) shows what it does ("8 energy, finds 1 to 3, +10% chance, lasts 200 uses") and is one button, "Buy for
  250 Peachies", off when you can't pay, with "You have 2" once owned. The Wooden one is listed first, then the Iron one.
- **TOWNUI-5** After a trade: a toast ("+15 Peachies", "−40 Peachies", DS-11), the footer's Peachies changes,
  the rows update (an item sold out disappears), and the person speaks. Buttons are busy until the
  answer comes. A server refusal shows its message and refreshes the rows.

## Ideas / not now

- None yet.
