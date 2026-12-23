# Bag and You

Rule prefix: `BAG` · Code: `frontend/src/components/InventoryGrid.tsx`, `src/itemInfo.ts`,
`src/App.tsx` (Profile) · Game rules: [design/items.md](../design/items.md),
[design/player.md](../design/player.md), [design/account.md](../design/account.md)

The Bag (a launcher tile) shows what you carry; Profile (another) is your character card, your
skills, and your name and picture.

## The Bag

- **BAG-1** The page is titled "Bag". It opens filled with what the game last knew (SHELL-10); if nothing is
  known yet, soft placeholder tiles show, never text.
- **BAG-2** A grid of tiles, 3 per row: the item's picture, its name under it, and its count in a
  badge on the picture's corner. Peachies are not a tile (the footer shows them). With nothing else:
  "Your backpack is empty."
- **BAG-3** Category chips above the grid: All, then only the categories with something in them
  (Tools, Fish, Stone and jewels, Wood and finds, Keepsakes, Seeds, Crops, Animals, Food, Medals). A chip
  filters the grid.
- **BAG-4** Tapping a tile opens a sheet (DS-10): the picture, name, how many, its category, where
  it comes from, and, for items someone buys, that shop's price read when the sheet opens ("Gill
  pays 5 Peachies each") with a button to that shop. No price if the read fails or the shop doesn't
  list it; tools show no price, but each one's uses left, with the one in use marked. No made-up descriptions or rarity.
- **BAG-8** Food's sheet says what it gives ("+3 health, +5 energy") and has an Eat button (COOK-4; Drink for Coffee and Milk, COOK-7). A toast says
  what it added, and the sheet stays open for another until the last one is gone. When it would add nothing (COOK-5) or in a
  battle the button is off and says why.
- **BAG-5** If the backpack can't be read, the offline screen shows; with the database down, the
  closed message.

## Profile

- **BAG-6** Profile starts with a character card: your portrait (96 points) and your name, each with a
  pencil (ACCOUNT-6), "Level N"
  and the skill levels to the next (PLAYER-15). The farm's name and day count are on the farm page
  (FARMUI-1).
- **BAG-7** Under the card: your skills (SKILL), the last thing on the page.

## Ideas / not now

- None yet.
