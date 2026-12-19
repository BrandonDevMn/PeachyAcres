# 027 Tools in the shops

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

Players who lost their tool (or never had one, like characters made before mining) can get one
in town: Gill McReel sells fishing poles, Rocky McPebble sells pickaxes. The starter tool is
free when you don't have one. Better tools come later.

## Decided with the user (2026-12-18)

- Gill sells fishing poles; Rocky sells pickaxes.
- The player can get better ones **later**: better tools will cost less energy and have better
  odds. Not in this spec ("we'll get there").
- The **starter** tool costs **0 Gold if you don't have one**.
- **If you already have one, you can't take another**: the row says "You have one" with no button.

## Rules

1. **For sale.** Each merchant's page (specs 023, 026) gets a "For sale" section between the
   greeting and "You have {n} Gold": one row per tool they sell. Today: Gill, "Fishing pole";
   Rocky, "Pickaxe". Each row: the tool's picture, its name, "Starter", and either a button
   "Take one (free)" or, if you already carry one, "You have one" and no button.
2. **Taking the starter** (server): the tool must be one this merchant sells (else 400
   `not_for_sale`); you must not already have one (else 409 `already_have`, "You already have
   one."). It costs 0 Gold and adds 1 of the tool. Two requests at once never give two.
3. **After taking it:** Gill says "There you go! Now go hook 'em." Rocky says "A fine pick! Be
   gentle with the rocks." The row turns into "You have one".
4. **Prices come from the server**, like the buying prices. The starter is free only because the
   server says so.
5. Nothing else changes: tools are still never used up, and the selling rows work as before.
   Merchants don't buy tools.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me/gill`, `/api/v1/me/rocky` | none | 200 `{ "prices": [...], "stock": [{ "itemId": "fishing-pole", "price": 0 }] }` | 401 |
| POST | `/api/v1/me/gill/purchases`, `/api/v1/me/rocky/purchases` | `{ "itemId": "pickaxe" }` | 200 `{ "itemId", "quantity": 1, "goldSpent": 0, "items": InventoryItem[] }` | 400 `not_for_sale`, 409 `already_have`, 429 |

`stock` is a new response field (additive). `already_have` joins spec 011's codes. Both purchase
routes get player-isolation cases (spec 024).

## Edge cases

- An older page doesn't know `stock` and shows no "For sale" section until it reloads.
- Characters made before spec 025 (no pickaxe) and players without a pole can now get them free.
- If the tool is gone between showing the page and pressing (another device), the server's 409
  refreshes the row.

## Acceptance criteria

- [x] AC-1: Gill lists "Fishing pole" and Rocky "Pickaxe" under "For sale", marked Starter.
- [x] AC-2: Without the tool: "Take one (free)" adds it at 0 Gold; the merchant says his line.
- [x] AC-3: With the tool: "You have one", no button; the server answers 409 `already_have`.
- [x] AC-4: Taking a tool the merchant doesn't sell is 400 `not_for_sale`; parallel takes never
      give two.
- [x] AC-5: The `stock` field and the purchase answer are pinned by tests; isolation cases exist.

Tests: `backend/tests/game/merchants.test.ts`, `backend/tests/routes/shop-tools.test.ts`,
`frontend/tests/shop-tools.test.tsx`, plus isolation cases. Code: `STOCK` in
`backend/src/game/merchants.ts`, the purchases route in `backend/src/routes/merchant.ts`, the For
sale section in `frontend/src/components/MerchantScreen.tsx`. Today every price is 0; a priced tool
will need Gold taken in the same statement (later spec).

## Open questions

1. **Later:** better tools (less energy, better odds) and their prices.

Changed 2026-12-18 (spec 030): purchases take an optional quantity and priced items take Gold; Petunia gives a free starter Watering can.
