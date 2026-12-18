# 030 Clementine Hayseed, seed seller

**Status:** Draft
**Last updated:** 2026-12-18

## Goal

The third person in Peachyville sells seeds and buys crops (spec 029).

## Decided with the user (2026-12-18)

- A new seed seller in town. She sells seeds for **10 Gold** each and buys crops for **40 Gold**.
- Claude drafts her (below) for the user to approve.

## Who she is (draft)

**Clementine Hayseed.** A cheerful old gardener who talks to her seedlings and swears they talk
back. She sells seeds by the handful, buys anything that grows out of the ground, and keeps a
scarecrow named Bartholomew who, she insists, is "just resting his eyes."

Catchphrase: "Water today, harvest someday!"

## Rules

Like Gill and Rocky (specs 023, 026, 027), with:

1. **Peachyville** lists her third: "Clementine Hayseed", "Sells seeds, buys crops", her portrait
   (`person-clementine`, supplied by the user: straw hat, gardening gloves, a seed pouch;
   Bartholomew the scarecrow in the background).
2. **For sale:** a starter **Watering can**, free to anyone without one (spec 027's rule: "Take
   one (free)", or "You have one"); then only **this season's** seeds, 10 Gold each, with "Buy 1 (10 Gold)" and "Buy 5
   (50 Gold)". In Winturr: "The ground's frozen, dear. Come back in Sprong!" Not enough Gold: the
   button is greyed out; the server answers 409 `not_enough_gold`.
3. **She buys** Strawberries, Peaches and Pumpkins for 40 Gold each (Sell 1 / Sell all).
4. **Greetings** (one at random):
   - "Bartholomew says hello. Well, he would if he were awake."
   - "My tomatoes told me you'd be stopping by!"
   - "Fresh seeds, fresh start. Isn't that lovely?"
   - "Talk to your plants, dear. They're excellent listeners."
   After a sale or purchase: "Water today, harvest someday!" With nothing to sell: "No crops yet?
   Plant a few seeds and give them a drink!"
5. **Paying:** the Gold and the seeds change hands together; can't go below 0 Gold.

## API

`GET /api/v1/me/clementine`, `POST /api/v1/me/clementine/sales`, `POST
/api/v1/me/clementine/purchases` (spec 027's purchase gains an optional `quantity`, default 1, and
priced items take Gold). New error `not_enough_gold`. Isolation cases (spec 024).

## Acceptance criteria

- [ ] AC-1: Peachyville lists Clementine third; her page, bio pop-up, greeting and lines.
- [ ] AC-2: She gives a free starter Watering can to anyone without one, and sells only this
      season's seeds at 10 Gold; no seeds in Winturr.
- [ ] AC-3: Buying 1 or 5 takes 10 or 50 Gold and adds the seeds together; not enough Gold is
      refused and changes nothing; parallel buys never go below 0 Gold.
- [ ] AC-4: She buys the three crops for 40 Gold each.
- [ ] AC-5: Shapes pinned; isolation cases; her portrait listed.

## Open questions

1. **To confirm at approval:** her name, bio, catchphrase and lines; Buy 1 / Buy 5.
