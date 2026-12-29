# The inventory

Rule prefix: `INV` · Code: `frontend/src/components/Inventory.tsx`, `ItemCard.tsx`, `ToolRows.tsx`, `HowMany.tsx`,
`src/inventory.ts` (finding, sorting, facts) · Game rules: [design/items.md](../design/items.md)

One component shows items everywhere. What can be done with them is each place's own: the Bag ([bag-and-you.md](bag-and-you.md)),
the guild ([guilds.md](guilds.md)), Admin ([design/admin.md](../design/admin.md)) and the pop-ups.

## Everywhere

- **INV-1** One component (`Inventory.tsx`) shows items everywhere: the Bag, a member's Bag, the guild chest, an admin's view of
  a player, the admin's list of every item, and every pop-up that picks an item. Each place only says which items, and what can be done.
  *Why:* a new item, fact or filter then shows up in all of them. The recipe pop-ups keep their own lists: they pick a
  recipe, not an item.
- **INV-11** Category chips on top, each with the picture of one of its items: All, then only the categories with something in them,
  in the order Tools, Fish, Stone and jewels, Wood and finds, Seeds, Crops, Animals, Food, Keepsakes, Medals. A chip filters, and a second tap lets go of it. When a chosen
  category empties, it's All again.
- **INV-15** In the player's own Bag a "Sell" chip comes after All when something can be sold. It leaves only that and opens a second row:
  Anyone, then each shopkeeper who buys something in it, with their face ("Gill buys"). It works together with the category, search and
  sort, and list rows say the price (a new one's, for a tool). When the chosen one has nothing left to buy, it's Anyone again. All undoes it.
- **INV-3** With more than `TOOLS_FROM` items, a bar under the chips has a search box, the sort and a grid/list button. The sort and
  the view are remembered on the phone, for every place at once.
- **INV-2** The grid is 5 across: a picture with its count at the bottom right, and no name (the card says it, and VoiceOver reads it). The
  list is a row each: picture, name, count and one line about it (what a tool does, what food gives, a fish's rarity, or its category).
- **INV-16** A fish has a dot in its rarity's color (FISHUI-5) at the bottom left of its picture, in the grid and the list, everywhere. VoiceOver reads the rarity after the
  count, and the card has the word. Nothing else has a rarity, so nothing else has a dot (the user's choice, 2026-12-28).
- **INV-4** Sorts: kind (the chips' order), name, count (most first), price (what the shop pays for one, highest first; what nobody
  buys goes last) and rarity (Mythic first; what has none goes last). Ties keep the Bag's order. Sorting never changes anything saved.
- **INV-5** Search finds items where every word typed starts a word of the name, category, tier or rarity, in any case ("iron", "mythic").
  With no match: "Nothing matches." and Clear, which shows everything again.

## One item

- **INV-6** A tap opens the item's card (a pop-up, DS-10). On top, always: picture, name, how many, category, and a fish's rarity or a
  tool's tier. Then its tabs (INV-14). At the bottom, on every tab: what can be done here, then Close. Nothing is made up: a line or tab
  with nothing to say isn't there. It goes when the last of the item does. Prices are `balance.shops.buys`; the server decides the sale.
- **INV-14** The card's tabs, each only when it has something: **About** (what it does or gives, where it comes from, who buys it for how
  much), **Yours** (the player's own tools of this kind and tier, each with its uses left; of several, each with its own Use and Throw away),
  **Compare** (INV-7) and **Used in** (each recipe: what it makes, everything it takes and, for the player's own things, how many they have;
  "Common fish" counts them all, COOK-2). It opens on About. With only About there's no row of tabs. The tabs are as tall as the tallest,
  up to a limit and then they scroll, so the buttons never move.
- **INV-7** In the player's own Bag, a tool's Compare tab puts it next to the one in use, when that's another tier or enchantment (MAGICUI-5): each number that differs, as
  "7 → 6", with "better" or "worse" in words and color.
- **INV-8** Where nothing can be done with an item (a member's Bag), the card only has Close.

## Picking

- **INV-9** In a pop-up that picks an item, a tap picks it. An item that can't be picked is dimmed and says why. Closing picks nothing.
- **INV-10** Choosing how many: − / a number to type / + and All, from 1 to the most allowed. The button says the number. Outside that it's
  off, with "1 to 12" under it. With only one there's nothing to choose.
- **INV-13** (device) The search box and the number stay in view with the keyboard up, on a page and in a pop-up.

## Ideas / not now

- A size limit, or slots to arrange, split and merge: no (the user, 2026-12-24). Every item is one stack with no top.
- Starring items, a dot on new ones, and the Bag's total worth: offered and declined (2026-12-24).
- Selling several things at once, or Sell all: one at a time (the user, 2026-12-24).
- A panel above the footer bar before the pop-up: tried, and one step too many (2026-12-24). INV-12 is retired.
- Quality, binding and sets of gear: the game has none. Each would be a line or section of the card.
