# 040 Marnie McKeepsake, keepsake buyer

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

The fifth person in Peachyville buys the drops from battles (spec 039). From the user's package
(`docs/ux-handoff/marnie/CONTENT.json`, canonical over the design card).

## Decided with the user (2026-12-18)

- **Marnie McKeepsake** ("Marnie's Keepsake Corner"). Bio: "A cheerful collector of curious
  critter keepsakes, Marnie loves the stories behind every find. She insists every bone has a
  funny story and keeps a tiny sweater knitted from Sasquatch fluff on display. Nobody has the
  heart to tell her it only has one sleeve."
- Catchphrase: "I've got a bone to pick — and I'll pay for it!"
- Greetings (one at random per visit): "Welcome to my little keepsake corner!" / "Ooh! Back from
  an adventure, are we?" / "Any tales to go with those scales?" / "Let's see what curious
  treasures you've brought me today!"
- With nothing to sell: "No keepsakes today? No bones about it — there's always another
  adventure!"
- **Prices:** Bone, Serpent Scale and Tuft of Fur, **15 Gold each**. She sells nothing.

## Rules

Like Rocky and Timber (specs 026, 038, with spec 033's shop):

1. **Peachyville** lists Marnie fifth: "Marnie McKeepsake", "Buys battle keepsakes", her portrait.
2. **Her page:** her bio in the pop-up; greeting at random; after a sale the catchphrase; no Buy
   section (she has no starter tool).
3. **New items** (after the foraging items): Bone, Serpent Scale, Tuft of Fur (`bone`,
   `serpent-scale`, `tuft-of-fur`), Bag category "Keepsakes", facts "From Rattlebones in the
   tunnels" and so on, sold to Marnie.
4. **Server:** prices only on the server; sales atomic; can't oversell; anything else
   `not_for_sale`.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me/marnie` | none | 200 `{ "prices": [...], "stock": [] }` | 401 |
| POST | `/api/v1/me/marnie/sales` | `{ "itemId", "quantity" }` | 200 `{ "itemId", "quantity", "goldEarned", "items" }` | 400, 409, 429 |

## Art (requested 2026-12-18)

`person-marnie`, `item-bone`, `item-serpent-scale`, `item-tuft-of-fur`.

## Acceptance criteria

- [x] AC-1: Peachyville lists Marnie fifth; her page, bio, greetings and lines.
- [x] AC-2: Prices 15 each; no stock; shape pinned.
- [x] AC-3: Sales atomic, can't oversell, refuse other items; isolation cases.
- [x] AC-4: The new items in the Bag with category and facts; icons listed.

## Open questions

None, once the art arrives.

## Notes from building

- Built 2026-12-18. Art from the user's combat art zip, cut from its large original
  (`import-panel-art.py`; enemy frames trimmed per monster to one shared box). Starter tools
  became optional per merchant (Marnie has none).
- Tests: `backend/tests/routes/marnie-mckeepsake.test.ts`, `frontend/tests/marnie-mckeepsake.test.tsx`.
