# Items

Rule prefix: `ITEM` · Code: `backend/src/shared/items.ts` (the list), `game/inventory.ts`,
`routes/inventory.ts`, `frontend/src/itemInfo.ts` (categories, where things come from, who buys
them) · Screens: [ux/bag-and-you.md](../ux/bag-and-you.md)

Everything a player carries is a stack of one item in their backpack, Peachies included. The server
owns every amount; the page only shows them. Each system's doc says how its items are found, made,
bought and sold.

## Rules

- **ITEM-1** The items are the fixed list `ITEMS` in `shared/items.ts`, each with an id and the
  name players see; their order is the Bag's order. Medals are the one open-ended kind: ids like
  `gold-medal-3` (`medalOf`), sorted after the list by colour (gold first), then tier.
  *Why a pattern for medals:* medal tiers have no top, so they can't all be listed.
- **ITEM-2** Each farm has at most one stack per item, with a whole-number quantity of 1 or more.
  An empty stack is deleted, never kept at 0. Unknown ids are never shown. Money is an item like
  any other. A tool's stack is how many of that tier there are; their durability is SKILL-11.
  *Why money is an item:* the user's choice over a separate money count; trades are just item moves.
- **ITEM-3** A new character starts with nothing. The Wooden tools are free starters from their
  shops (TOWN).
- **ITEM-4** `GET /api/v1/me/inventory` returns only this farm's items, in list order. Items only
  change inside the server's actions, in the same write as whatever they pay for (BE gotchas: one
  D1 batch).
- **ITEM-5** Every item has a picture (`public/icons/item-<id>.png`, DS-4), a Bag category and a
  line about where it comes from (`itemInfo.ts`), except Peachies, which has no category.
- **ITEM-6** Money is called Peachies, "1 Peachy" for one (`shared/money.ts`). "Gold" is only a metal: Gold Ore,
  Gold tools and Gold medals. Its id is `gold`, and error codes such as `not_enough_gold` keep that word.
  *Why the id differs:* every player's money is saved under it, and installed pages read it (BE-7).

## Ideas / not now

- Usable items (food that restores energy, items in battle) (mentioned 2026-12-19).
- A collection book ("Peachypedia") with silhouettes of things not yet found (from the UX
  handoff, 2026-12-18).
- Building and decoration with wood and stone (from the foraging handoff).
