# Items

Rule prefix: `ITEM` · Code: `backend/src/shared/items.ts` (the list), `game/inventory.ts`,
`routes/inventory.ts`, `frontend/src/itemInfo.ts` (categories, where things come from, who buys
them) · Screens: [ux/bag-and-you.md](../ux/bag-and-you.md)

Everything a player carries is a stack of one item in their backpack, Gold included. The server
owns every amount; the page only shows them. Each system's doc says how its items are found, made,
bought and sold.

## Rules

- **ITEM-1** The items are the fixed list `ITEMS` in `shared/items.ts`, each with an id and the
  name players see; their order is the Bag's order. Medals are the one open-ended kind: ids like
  `gold-medal-3` (`medalOf`), sorted after the list by colour (gold first), then tier.
  *Why a pattern for medals:* medal tiers have no top, so they can't all be listed.
- **ITEM-2** Each farm has at most one stack per item, with a whole-number quantity of 1 or more.
  An empty stack is deleted, never kept at 0. Unknown ids are never shown. Gold is an item like
  any other.
  *Why Gold is an item:* the user's choice over a separate money count; trades are just item moves.
- **ITEM-3** A new character starts with nothing. The Wooden gathering tools, Watering can, Sword
  and Milk pail are free starters from their shops (TOWN).
- **ITEM-4** `GET /api/v1/me/inventory` returns only this farm's items, in list order. Items only
  change inside the server's actions, in the same write as whatever they pay for (BE gotchas: one
  D1 batch).
- **ITEM-5** Every item has a picture (`public/icons/item-<id>.png`, DS-4), a Bag category and a
  line about where it comes from (`itemInfo.ts`), except Gold, which has no category. The Stone to
  Diamond tools show the Wooden one's picture until their own arrive (`itemPicture`).

## Ideas / not now

- Usable items (food that restores energy, items in battle) (mentioned 2026-12-19).
- A collection book ("Peachypedia") with silhouettes of things not yet found (from the UX
  handoff, 2026-12-18).
- Crafting, building and decoration with wood and stone (from the foraging handoff).
