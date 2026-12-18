# 008 Inventory

**Status:** Draft
**Last updated:** 2026-12-18

## Goal

Players have an inventory, reached from their page. A new character starts with 10 gold and a
fishing pole.

## Decided with the user (2026-12-18)

- The inventory lives on the player page. Its icon is the backpack
  (`docs/specs/art/008-inventory-backpack-reference.png`).
- After character creation the player has two things in their inventory: 10 gold
  (`008-gold-reference.png`, a gold coin with a sprout) and a fishing pole
  (`008-fishing-pole-reference.png`).
- **Gold is an item like any other:** a stack of "Gold" in the item list, quantity 10.
- **Your page lists "Inventory"** as a row (backpack icon). It opens the Inventory menu, which
  shows your items as a **grid of tiles** (icon with a count).

## Rules

Draft. Waiting on the open questions.

## Edge cases

- Items are game data: the server owns them (CLAUDE.md). The browser only shows them.
- Characters that already exist (the user's test farm) were made before this spec.
- **Placeholder conflict:** migration 0001 has a leftover `inventory` table tied to the old
  placeholder `players` table, not to `farms`. It cannot be used as it is.

## Acceptance criteria

Written once the open questions are answered.

## Open questions

1. ~~Gold~~ Answered 2026-12-18: an item like any other.
2. ~~How it looks~~ Answered 2026-12-18: an Inventory row on your page opens a grid of item tiles.
3. Do existing characters get the starting items too?
4. The placeholder tables from migration 0001: drop them, or leave them?
5. Item names and descriptions.
