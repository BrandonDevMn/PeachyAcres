# 097 Money is called Peachies

**Status:** Approved (2026-12-22). Ships with 096, once its pictures arrive.
**Touches:** every doc, screen, message and library book that says "Gold" for money. No migration.

## Goal

Money gets its own name, so it isn't confused with Gold Ore and Gold tools.

## Rules

- **ITEM-6** (new) Money is called Peachies, "1 Peachy" for one. "Gold" is only a metal: Gold Ore, Gold tools and Gold
  medals. Inside the code its id stays `gold`, and so do error codes such as `not_enough_gold`.
  *Why the id stays:* every player's money is saved under it, and old pages read it (BE-7).

## Tech notes

- One helper says an amount, so "1 Peachy" and "2 Peachies" are always right.
- Townspeople's lines the user wrote change only that word (the user's yes, 2026-12-22): "Three Peachies! The reels
  approve."
- Past News Board updates change that word too, so the board doesn't mention a money that doesn't exist.

## Acceptance

- A test that no screen or message calls money "Gold".
- Screenshots: a shop's Buy tab and the launcher, to see that the longer word fits.

## Open questions

None. The coin keeps its picture unless the user wants a new one.
