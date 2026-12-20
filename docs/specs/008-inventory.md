# 008 Inventory

**Status:** Built (2026-12-18, v0.14; on-device check pending)
**Last updated:** 2026-12-18


> **Changed:** Spec 031 (2026-12-19): the Inventory is the Bag tab's first page; your page no longer has an Inventory row.

## Goal

Players have an inventory, reached from their page. A new character starts with 10 gold and a
fishing pole.

## Decided with the user (2026-12-18)

- The inventory lives on the player page. Its icon is the backpack
  (`docs/art/reference/008-inventory-backpack-reference.png`).
- After character creation the player has two things in their inventory: 10 gold
  (`008-gold-reference.png`, a gold coin with a sprout) and a fishing pole
  (`008-fishing-pole-reference.png`).
- **Gold is an item like any other:** a stack of "Gold" in the item list, quantity 10.
- **Your page lists "Inventory"** as a row (backpack icon). It opens the Inventory menu, which
  shows your items as a **grid of tiles** (icon with a count).
- **Only new characters** get the starting items. Existing characters start empty.
- **The placeholder schema goes:** a new migration drops `players`, `plots` and `inventory` from
  migration 0001 (all empty), and `backend/src/game/crops.ts` and its test are deleted.

## Rules

1. **Starting items.** When a character is saved (spec 003), the farm gets 10 Gold and 1 Fishing
   pole in the same database write. Nothing else gives or takes items yet.
2. **Items** (a fixed list on the server; names shown to the player):
   - `gold`: "Gold"
   - `fishing-pole`: "Fishing pole"
   Each farm has at most one stack per item, with a whole-number quantity of 1 or more.
3. **Your page** content: the back row (Crossroads), then an "Inventory" row (backpack icon,
   "Everything you carry"), then "More coming soon." The old "Coming soon" goes.
4. **Inventory menu.** Top bar: your icon, "Peachy Acres" above "Inventory", the backpack icon,
   which opens the pop-up: "Your backpack holds everything you carry. Items you find, buy and
   catch will show up here."
5. **Inventory content:** first the back row, which goes back to **your page** ("‹", waving-farmer
   icon, "Your page", "Back to your page"). Then a grid of item tiles, 3 per row, in the order of
   the list above. A tile shows the item's icon, its name under it, and its count in a badge on
   the icon's corner. Tiles are not buttons yet. With no items: "Your backpack is empty."
6. **Server owns the inventory.** The browser asks for it and shows it; it never sets amounts.

### Icons

Cut from the reference art like the menu icons (rounded tile, transparent corners):
`frontend/public/menus/inventory.png`, `frontend/public/items/gold.png`,
`frontend/public/items/fishing-pole.png`.

## Data

Migration 0005: drop `plots`, `inventory` and `players` (placeholders from 0001, empty), then
create `inventory`: `farm_id` (points at `farms`), `item_id`, `quantity` (integer, 1 or more),
primary key (`farm_id`, `item_id`).

## API (needs a session, spec 002)

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/inventory` | none | `{ items: [{ itemId, quantity }] }` in list order | 401 |

## Edge cases

- Items are game data: the server owns them (CLAUDE.md). The browser only shows them.
- Existing characters (the user's test farm) have an empty inventory: "Your backpack is empty."
- Saving a character and getting the starting items happen together: never one without the other.

## Acceptance criteria

- [x] AC-1: A newly saved character's farm has exactly 10 Gold and 1 Fishing pole.
- [x] AC-2: If saving the character fails, no items are given; a second save gives no more items.
- [x] AC-3: `GET /api/inventory` returns the farm's items in list order, and 401 without a session.
- [x] AC-4: Your page shows the back row, the Inventory row and "More coming soon."
- [x] AC-5: The Inventory row opens the Inventory menu (bar, backpack icon, pop-up text).
- [x] AC-6: The Inventory grid shows Gold with "10" and Fishing pole with "1", icons and names.
- [x] AC-7: With no items it says "Your backpack is empty."
- [x] AC-8: The Inventory back row returns to your page.
- [x] AC-9: The placeholder tables and `crops.ts` are gone; tap targets are at least 44 points.

Tests: `backend/tests/game/inventory.test.ts`, `backend/tests/routes/inventory.test.ts`,
`frontend/tests/inventory.test.tsx`. Items live in `backend/src/shared/items.ts`; starting items in
`backend/src/game/inventory.ts`. Pages, icons and back rows: `PAGES` and `BACK_TO` in
`frontend/src/menus.ts`. Icons cut by `frontend/scripts/make-menu-icons.py`.

## Open questions

1. ~~Gold~~ Answered 2026-12-18: an item like any other.
2. ~~How it looks~~ Answered 2026-12-18: an Inventory row on your page opens a grid of item tiles.
3. ~~Existing characters~~ Answered 2026-12-18: no, only new ones.
4. ~~Placeholder tables~~ Answered 2026-12-18: drop them now.
5. **To confirm at approval:** item names, the Inventory pop-up text, the empty message, and
   the back row going to your page.

Changed 2026-12-18 (spec 025): new characters also start with a Pickaxe. Existing characters are unchanged.
