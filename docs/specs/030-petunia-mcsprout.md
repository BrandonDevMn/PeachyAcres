# 030 Petunia McSprout, seed seller

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

The third person in Peachyville sells seeds and buys crops (spec 029).

## Decided with the user (2026-12-18)

- A new seed seller in town. She sells seeds for **10 Gold** each and buys crops for **40 Gold**.
- The user named and described her (below).

## Who she is (the user's)

**Petunia McSprout.** A cheerful, eccentric gardener who sells seeds and buys freshly harvested
crops. Petunia talks to her plants, gives her pumpkins names, and insists that gossip helps
vegetables grow faster. She has a suspicious amount of dirt in her pockets and considers Winturr a
personal insult.

Catchphrase: "Lettuce do business!"

## Rules

Like Gill and Rocky (specs 023, 026, 027), with:

1. **Peachyville** lists her third: "Petunia McSprout", "Sells seeds, buys crops", her portrait
   (`person-petunia`, supplied by the user: a cheerful gardener, dirt on her pockets, a seed
   pouch, maybe a named pumpkin).
2. **For sale:** a starter **Watering can**, free to anyone without one (spec 027's rule: "Take
   one (free)", or "You have one"); then only **this season's** seeds, 10 Gold each, with "Buy 1 (10 Gold)" and "Buy 5
   (50 Gold)". In Winturr: no seeds, only her Winturr line (rule 4). Not enough Gold: the
   button is greyed out; the server answers 409 `not_enough_gold`.
3. **She buys** Strawberries, Peaches and Pumpkins for 40 Gold each (Sell 1 / Sell all).
4. **Greetings** (one at random), written from her bio:
   - "Have you met Gordon? He's my prize pumpkin. Say hello, Gordon!"
   - "Psst! The carrots say the radishes are seeing each other."
   - "Don't mind the dirt, dear. It's lucky dirt."
   - "A little gossip and a lot of water. That's my secret!"
   After a sale or purchase: "Lettuce do business!" With nothing to sell: "No crops yet? Plant
   a few seeds and tell them something juicy!" In Winturr (no seeds): "Winturr. Ugh. Don't get
   me started. Come back in Sprong!"
5. **Paying:** the Gold and the seeds change hands together; can't go below 0 Gold.

## API

`GET /api/v1/me/petunia`, `POST /api/v1/me/petunia/sales`, `POST
/api/v1/me/petunia/purchases` (spec 027's purchase gains an optional `quantity`, default 1, and
priced items take Gold). New error `not_enough_gold`. Isolation cases (spec 024).

## Acceptance criteria

- [x] AC-1: Peachyville lists Petunia third; her page, bio pop-up, greeting and lines.
- [x] AC-2: She gives a free starter Watering can to anyone without one, and sells only this
      season's seeds at 10 Gold; no seeds in Winturr.
- [x] AC-3: Buying 1 or 5 takes 10 or 50 Gold and adds the seeds together; not enough Gold is
      refused and changes nothing; parallel buys never go below 0 Gold.
- [x] AC-4: She buys the three crops for 40 Gold each.
- [x] AC-5: Shapes pinned; isolation cases; her portrait listed.

Tests: `backend/tests/game/merchants.test.ts`, `backend/tests/routes/petunia-mcsprout.test.ts`,
`frontend/tests/petunia-mcsprout.test.tsx`, plus isolation cases. Code: `stockFor` and `STARTERS`
in `backend/src/game/merchants.ts`, priced purchases in `backend/src/routes/merchant.ts`,
`PETUNIA_MCSPROUT` in `frontend/src/merchants.ts`.

## Open questions

None. Approved as written.
