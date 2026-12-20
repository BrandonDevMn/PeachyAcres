# Bag and You

Rule prefix: `BAG` · Code: `frontend/src/components/InventoryGrid.tsx`, `src/itemInfo.ts`,
`src/App.tsx` (the You page) · Game rules: [design/items.md](../design/items.md),
[design/player.md](../design/player.md), [design/account.md](../design/account.md)

The Bag (footer, and ☰) shows what you carry; the You page (☰) is your character card with your
skills, then Profile, Settings and Share.

## The Bag

- **BAG-1** The page's ⓘ text: "Your backpack holds everything you carry. Items you find, buy and
  catch will show up here." It opens filled with what the game last knew (SHELL-10); if nothing is
  known yet, soft placeholder tiles show, never text.
- **BAG-2** A grid of tiles, 3 per row: the item's picture, its name under it, and its count in a
  badge on the picture's corner. Gold is not a tile (the footer shows it). With nothing else:
  "Your backpack is empty."
- **BAG-3** Category chips above the grid: All, then only the categories with something in them
  (Tools, Fish, Stone and jewels, Wood and finds, Keepsakes, Seeds, Crops, Animals, Medals). A chip
  filters the grid.
- **BAG-4** Tapping a tile opens a sheet (DS-10): the picture, name, how many, its category, where
  it comes from, and, for items someone buys, that shop's price read when the sheet opens ("Gill
  pays 5 Gold each") with a button to that shop. No price if the read fails or the shop doesn't
  list it; tools show no price. No made-up descriptions or rarity.
- **BAG-5** If the backpack can't be read, the offline screen shows; with the database down, the
  closed message.

## The You page

- **BAG-6** A character card on top: your portrait (96 points), your name, "Level N" and the skill
  levels to the next (PLAYER-15), your farm's picture and name, and "Day {n} on the farm" (the
  day count + 1).
- **BAG-7** Under the card: your skills (SKILL), then the rows Profile and Settings, then the Share
  button (ACCOUNT-15). Back goes to the Crossroads.

## Ideas / not now

- None yet.
