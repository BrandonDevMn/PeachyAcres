# Town screens

Rule prefix: `TOWNUI` · Code: `frontend/src/components/TownGrid.tsx`, `MerchantScreen.tsx`,
`QuantityPicker.tsx` · Game rules: [design/town.md](../design/town.md)

Peachyville is a grid of the town's people and places; each shop leads with its person.

## Peachyville

- **TOWNUI-1** A two-column grid of tiles in the town's order (TOWN-1): the picture, the name and
  its line ("Buys anything with fins"). Each tile is at least 44 points tall and VoiceOver reads
  "Gill McReel, Buys anything with fins". The page's ⓘ text: "Peachyville is the town down the
  road from your farm. Soon you will shop, trade and meet your neighbours here."

## A shop

- **TOWNUI-2** A card on top: the portrait (112 points), the name and what they do, and a speech
  bubble under it (TOWN-6).
- **TOWNUI-3** Two sections: "Buy" (starter tools, then priced things) and "Sell" (what you carry
  that they buy, in Bag order, with "{price} Gold each"). Each says why when empty ("Nothing for
  sale this season." or the person's empty line).
- **TOWNUI-4** Choosing how many: each priced row has − / number / + and one button with the total
  ("Sell 3 for 15 Gold", "Buy 4 for 40 Gold"). The number starts at 1. Selling goes up to what you
  carry, with an "All" shortcut; buying goes up to the server's limit and never past what your Gold
  pays for. A starter is one button: "Take one (free)", or "You have one" with no button.
- **TOWNUI-5** After a trade: a toast ("+15 Gold", "−40 Gold", DS-11), the footer's Gold changes,
  the rows update (an item sold out disappears), and the person speaks. Buttons are busy until the
  answer comes. A server refusal shows its message and refreshes the rows.

## Ideas / not now

- None yet.
