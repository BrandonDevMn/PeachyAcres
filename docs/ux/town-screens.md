# Town screens

Rule prefix: `TOWNUI` · Code: `frontend/src/components/MerchantScreen.tsx`,
`QuantityPicker.tsx` · Game rules: [design/town.md](../design/town.md)

Each place in town is a tile in the launcher's Town section (SHELL-14); each page leads with its person.

(TOWNUI-1 is retired: the townspeople are launcher tiles, SHELL-14.)

## A shop

- **TOWNUI-2** The page's title is the place's name (TOWN-1). A card on top: the portrait (112
  points), the person's full name and what they do, and a speech bubble under it (TOWN-6).
- **TOWNUI-3** Two sections: "Buy" (starter tools, then priced things) and "Sell" (what you carry
  that they buy, in Bag order, with "{price} Gold each"). Each says why when empty ("Nothing for
  sale this season." or the person's empty line).
- **TOWNUI-4** Choosing how many: each priced row has − / number / + and one button with the total
  ("Sell 3 for 15 Gold", "Buy 4 for 40 Gold"). The number starts at 1. Selling goes up to what you
  carry, with an "All" shortcut; buying goes up to the server's limit and never past what your Gold
  pays for. A starter is one button: "Take one (free)", or "You have one" with no button.
  A better tool (TOWN-7) shows what it does ("8 energy, finds 1 to 3, +10% chance") and is one button, "Buy for
  250 Gold", off when you can't pay; "You have one" once owned. Tiers are listed Wooden to Diamond.
- **TOWNUI-5** After a trade: a toast ("+15 Gold", "−40 Gold", DS-11), the footer's Gold changes,
  the rows update (an item sold out disappears), and the person speaks. Buttons are busy until the
  answer comes. A server refusal shows its message and refreshes the rows.

## Ideas / not now

- None yet.
