# 038 Timber McStump, wood merchant

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

The fourth person in Peachyville: Timber McStump buys Oak Wood and the woodland discoveries
(spec 037) and hands out the starter Axe.

## Decided with the user (2026-12-18)

- **Timber McStump.** A burly, good-natured lumberjack who buys wood and unusual woodland
  discoveries. Timber claims he can identify any tree by licking its bark. He is terrified of
  squirrels and refuses to explain why. Catchphrase: "Wood you like to make a deal?"
- **Prices:** Oak Wood 2 Gold; Fairy Truffle, Golden Honeycomb, Royal Acorn and Frostcap
  Mushroom 50 Gold each (like Rocky).
- **Starter:** the Axe, free to anyone who has none (spec 027's rule; one at a time).

## Rules

Exactly like Rocky (spec 026) with spec 033's shop layout, and:

1. **Peachyville** lists Timber fourth, after Petunia: "Timber McStump", "Buys wood and woodland
   finds", his portrait.
2. **His page:** title "Timber McStump"; pop-up is his bio. Greeting, at random each visit
   (drafts):
   - "This bark tastes like oak. Trust me, I'd know."
   - "Did you hear that rustle? Was that a squirrel? Don't tell me if it was."
   - "Nothing beats the smell of fresh-cut wood. Except maybe syrup."
   - "Bring me anything from the woods. Except squirrels."
   After a sale: "Wood you like to make a deal?" After taking the Axe: "There you go! Swing from
   the hips." With nothing to sell: "Nothing from the woods yet? Grab an axe and get chopping!"
3. **Buy:** the Axe as a starter ("Take one (free)" / "You have one"). **Sell:** Oak Wood and
   discoveries you carry, with − / + and a total (spec 033).
4. **Server:** prices only on the server; sales atomic, can't oversell (409 `not_enough`);
   anything else is 400 `not_for_sale`; the starter once, `on conflict do nothing` (spec 027).

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me/timber` | none | 200 `{ "prices": [...], "stock": [...] }` | 401 |
| POST | `/api/v1/me/timber/sales` | `{ "itemId", "quantity" }` | 200 `{ "itemId", "quantity", "goldEarned", "items" }` | 400, 409, 429 |
| POST | `/api/v1/me/timber/purchases` | `{ "itemId": "axe" }` | 200 `{ "itemId", "quantity", "goldSpent", "items" }` | 400, 409, 429 |

## Acceptance criteria

- [x] AC-1: Peachyville lists Timber after Petunia; his page, bio, greetings and lines.
- [x] AC-2: Prices: Oak Wood 2, the four discoveries 50; shape pinned.
- [x] AC-3: Sales move items out and Gold in together; can't oversell; refuses other items.
- [x] AC-4: The free Axe once, only to someone without one.
- [x] AC-5: The three routes have player-isolation cases.
- [x] AC-6: Timber's portrait is a pixel icon listed in `icons.ts`.

## Open questions

None. The user kept the drafted words (2026-12-18).

## Notes from building

- Built 2026-12-18. Sales and the starter answer 200, like Gill's and Rocky's (the spec's first
  draft said 201). Tests: `backend/tests/routes/timber-mcstump.test.ts`,
  `backend/tests/game/merchants.test.ts`, `frontend/tests/foraging.test.tsx`.
