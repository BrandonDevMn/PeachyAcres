# 023 Gill McReel, fish buyer

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

The first person in Peachyville: Gill McReel, who buys fish for Gold. Fishing (specs 020 and
021) now has a reward.

## Decided with the user (2026-12-18)

- **Gill McReel**, in town. A jolly, slightly fish-smelling merchant who buys anything with fins.
  Gill claims to have caught a fish bigger than the town hall, though the story gets longer every
  time he tells it. Nobody knows what he does with all the fish he buys, and nobody really wants
  to ask. Catchphrase: "You hook 'em, I book 'em!"
- **Prices:** Trout 5 Gold; Bloom Bass, Sunburn Trout, Pumpkin Perch and Frostbite Flounder 20
  Gold each.
- **Selling:** each fish you carry is a row with its price and two buttons, "Sell 1" and "Sell
  all". No confirm.
- **Look and talk:** Claude draws a pixel portrait; Gill greets you with a line drawn from his
  bio, and says his catchphrase after a sale.

## Rules

1. **Peachyville** (spec 007) gets its first row, replacing "Coming soon": "Gill McReel", "Buys
   anything with fins", his portrait.
2. **Gill's page:** menu top bar titled "Gill McReel", his portrait at the right; the pop-up is
   his bio (above). Content, top to bottom:
   - the back row to Peachyville;
   - Gill's portrait (large) with a speech bubble: a greeting picked at random each visit from:
     - "Ahoy! Did I ever tell you about the fish bigger than the town hall?"
     - "Fins? I'll buy 'em. Don't ask what for."
     - "Smell that? That's the smell of business!"
     - "That fish story? It got bigger since yesterday. So did the fish."
   - "You have {n} Gold";
   - one row per fish in the backpack (in inventory order): picture, name, "×{count}", "{price}
     Gold each", buttons "Sell 1" and "Sell all ({total} Gold)";
   - with no fish: "Come back when you've hooked something!"
3. **A sale** (server): the player sells N of one fish (1, or all they have). The server checks
   the item is a fish Gill buys (else 400 `not_for_sale`) and that they have at least N (else 409
   `not_enough`). It removes N of the fish and adds N × price Gold, saved together. Gill's prices
   live on the server; the app shows what the server says.
4. **After a sale:** the speech bubble says "You hook 'em, I book 'em!", the Gold line and the
   rows update (a fish sold out disappears). Buttons are busy until the answer comes.
5. **Gold** is the inventory's Gold item (spec 008). It appears in the inventory as before.
6. Selling doesn't use energy or move time.

## Data

No new tables. Sales change `inventory` rows (the fish and `gold`).

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me/gill` | none | 200 `{ "prices": [{ "itemId": "trout", "price": 5 }, ...] }` | 401 |
| POST | `/api/v1/me/gill/sales` | `{ "itemId": "trout", "quantity": 3 }` | 200 `{ "itemId", "quantity", "goldEarned", "items": InventoryItem[] }` | 400 `bad_request` / `not_for_sale`, 409 `not_enough`, 429 |

200 for a sale (an action). `not_for_sale` and `not_enough` join spec 011's error codes.

## UI

Peachyville: Gill's row. Gill's page as above.

## Edge cases

- Selling from two devices at once never sells more fish than the player has.
- Selling a fish the player doesn't have is 409 `not_enough`; the app refreshes the rows.
- A Gill-buys list on the server that changes later (a new fish) shows up without an app update.
- An older page doesn't know Gill and keeps showing Peachyville's "Coming soon" until it reloads.

## Acceptance criteria

- [x] AC-1: Peachyville lists Gill McReel with his portrait and line; his page has the bar, the
      pop-up bio and the back row.
- [x] AC-2: The greeting is one of the four lines.
- [x] AC-3: `GET /api/v1/me/gill` answers the five prices (Trout 5, the seasonal fish 20); shape
      pinned.
- [x] AC-4: Selling 1 and selling all move fish out and Gold in, together; the answer is pinned.
- [x] AC-5: Selling something that isn't a fish is 400 `not_for_sale`; more than you have is 409
      `not_enough`; nothing changes.
- [x] AC-6: Two sales at once never oversell.
- [x] AC-7: The page lists only fish you carry, with prices and both buttons; no fish shows "Come
      back when you've hooked something!"
- [x] AC-8: After a sale, the bubble says "You hook 'em, I book 'em!" and the Gold and rows update.
- [x] AC-9: Gill's portrait is a 48 x 48 pixel icon listed in `icons.ts`.

Tests: `backend/tests/game/gill.test.ts`, `backend/tests/routes/gill.test.ts`,
`frontend/tests/gill-mcreel.test.tsx`. Code: `backend/src/game/gill.ts`, `backend/src/routes/gill.ts`,
`frontend/src/components/GillScreen.tsx`. Portrait: `frontend/scripts/draw-people.py` (`person-gill`).

## Open questions

None. Approved as written.
