# 041 The sword, and starting with nothing

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

Fighting needs a sword (spec 039), and every tool works the same way: nobody starts with one,
and each is a free starter from its shop (spec 027's rule).

## Decided with the user (2026-12-18)

- **A Sword is needed to fight.** Without one, Attack is greyed out in a battle and Run is the
  only way out (Run is unchanged: d20 11+ escapes, otherwise the enemy hits back). With one,
  Attack is as today: d4+1, and the enemy hits back with a d2.
- **Marnie McKeepsake gives the Sword** as a free starter to anyone who has none (her shop gets
  a Buy section). Like every starter: free, one at a time, never used up.
- **New characters start with nothing:** no Gold, no tools. All four tools and the Sword come
  from the shops for free: Fishing pole (Gill), Pickaxe (Rocky), Watering can (Petunia), Axe
  (Timber), Sword (Marnie).

## Rules

1. **Existing characters keep what they have** (the user's earlier rule for changes like this,
   spec 018). Only characters made after this ships start empty.
2. **Attack without a Sword** (server): 409 `no_sword`, "You need a sword. Marnie McKeepsake
   gives your first one free." No turn used, nothing rolled. The battle screen greys out Attack
   and shows that line under the buttons. Item and Run work as before.
3. **New item:** Sword (`sword`), after the tools in the Bag's order; Bag category Tools; fact
   "From Marnie McKeepsake".
4. **Starting backpack:** empty. The Crossroads' "Today on the farm" already points new players
   at Petunia for seeds (spec 031); with no Gold they earn it first by fishing, mining or
   foraging once they have the tool.
5. Marnie's thanks line after taking the Sword: "Every adventurer needs one! Bring me back a
   story." (draft).

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me/marnie` | none | 200 `{ "prices": [...], "stock": [{ "itemId": "sword", "price": 0 }] }` | 401 |
| POST | `/api/v1/me/marnie/purchases` | `{ "itemId": "sword" }` | 200, as the other starters | 400, 409 `already_have` |
| POST | `/api/v1/me/battle/turns` | as today | as today | + 409 `no_sword` |
| POST | `/api/v1/me/character` | as today | as today; the new character's backpack is empty | |

`no_sword` joins spec 011's codes. No migration.

## Art (requested 2026-12-18)

`item-sword`.

## Acceptance criteria

- [x] AC-1: A new character's backpack is empty; existing ones are unchanged.
- [x] AC-2: Marnie hands out one free Sword to anyone without one; `already_have` otherwise.
- [x] AC-3: Attack without a Sword is 409 `no_sword`, no turn used; with one it works as before.
- [x] AC-4: The battle screen greys out Attack without a Sword and says why; Run still works.
- [x] AC-5: The Sword is in the Bag (Tools, "From Marnie McKeepsake"); its icon is listed.

## Open questions

None. The user approved the drafted line (2026-12-18).

## Notes from building

- Built 2026-12-18 with the user's sword picture. Every shop now has a starter, so the
  "no starter" case added for Marnie in spec 040 is gone. Character creation skips the item insert
  when there are no starting items (an insert of no rows isn't allowed).
- The battle screen checks the backpack for a Sword; if it can't load, Attack stays on and the
  server's `no_sword` answer explains.
- Tests that used the old starting pole or pickaxe now give their characters the tool.
