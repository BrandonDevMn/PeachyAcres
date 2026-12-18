# 026 Rocky McPebble, jewel merchant

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

The second person in Peachyville: Rocky McPebble buys Stone and jewels, the way Gill McReel
(spec 023) buys fish.

## Decided with the user (2026-12-18)

- **Rocky McPebble.** An eccentric geologist who insists every rock has feelings. He buys stone
  and precious jewels, keeps a pet pebble named Gerald, and gets unreasonably excited about shiny
  objects. Catchphrase: "Never take a good rock for granite!"
- **Prices:** Stone 2 Gold; Bloomstone, Sunburst Ruby, Amberleaf and Frost Sapphire 50 Gold each.

## Rules

Exactly like Gill (spec 023 rules 2 to 6), with:

1. **Peachyville** lists Rocky second, after Gill: "Rocky McPebble", "Buys stone and jewels", his
   portrait (Claude draws it: wild hair, magnifying glass, Gerald the pebble).
2. **His page:** bar titled "Rocky McPebble"; pop-up is his bio. Greeting, at random each visit:
   - "Careful where you step! That pebble has feelings."
   - "Have you met Gerald? He's a pebble. He's a little shy."
   - "Ooh! Is that something shiny in your pocket?"
   - "Every rock has a story. Most of them are about being a rock."
   After a sale: "Never take a good rock for granite!" With nothing to sell: "No rocks? Gerald is
   disappointed. Come back with something shiny!"
3. **Rows:** each Stone or jewel you carry, with price, "Sell 1" and "Sell all ({total} Gold)".
4. **Server:** his prices only on the server; a sale is atomic and can't oversell; selling
   something he doesn't buy is 400 `not_for_sale`, more than you have 409 `not_enough`.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me/rocky` | none | 200 `{ "prices": [...] }` | 401 |
| POST | `/api/v1/me/rocky/sales` | `{ "itemId", "quantity" }` | 200 `{ "itemId", "quantity", "goldEarned", "items" }` | 400, 409, 429 |

## Acceptance criteria

- [x] AC-1: Peachyville lists Rocky after Gill; his page, bio pop-up and back row.
- [x] AC-2: The greeting is one of the four lines; the catchphrase after a sale; the no-rocks line.
- [x] AC-3: Prices: Stone 2, the four jewels 50; shape pinned.
- [x] AC-4: Sales move items out and Gold in together; can't oversell; refuses fish and tools.
- [x] AC-5: Both new routes have player-isolation cases (spec 024).
- [x] AC-6: Rocky's portrait is a pixel icon listed in `icons.ts`.

Tests: `backend/tests/game/merchants.test.ts`, `backend/tests/routes/rocky-mcpebble.test.ts`,
`frontend/tests/rocky-mcpebble.test.tsx`, plus isolation cases. Code: `backend/src/game/merchants.ts`
and `backend/src/routes/merchant.ts` (one route for Gill and Rocky), `frontend/src/merchants.ts` and
`frontend/src/components/MerchantScreen.tsx`. Portrait: `frontend/scripts/draw-people.py`.

## Open questions

None. Approved as written.
