# 048 Livestock: the dealer, cows, feed and milk

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

> **Changed by 056** (2026-12-19): Daisy also sells Cavaliers (200 Gold, two coats).

> **Changed by 053** (2026-12-19): a fed cow gives milk on 49% + the Ranching level; each cow milked gives 1 Ranching XP.

## Goal

A livestock dealer in Peachyville sells cows and feed and buys milk. Cows live in barns (spec
045), eat from the barn's trough, and give milk.

## Decided with the user (2026-12-19)

- **The dealer is Daisy McMoo** (the user's character and art). Cow art in a cozy 90s farm-sim
  style (the user's inspiration: Harvest Moon), an original design.
- **The dealer sells:** a free starter **Milk pail** (like the other tools), **feed for 1 Gold**,
  and **cows for 250 Gold** each. **The dealer buys milk for 20 Gold** (Claude's pick, "for now").
- **Cows go in the first open stall** (lowest barn with room). No barn: "Build a barn first";
  every stall full: "Your barns are full".
- **The trough:** 1 feed fills a barn's trough, costing 1 energy. One full trough feeds every cow
  in that barn for the night; it empties when you sleep.
- **Milking:** once per cow per day, 1 energy, needs the Milk pail. A cow that was fed last night
  gives milk on a **50%** roll; an unfed cow never does (0%). **Milk all** per barn milks every
  cow not milked today, as far as energy goes.
- **Names:** a new cow gets a random cute name; rename any time with the typed-name rules
  (3–20 characters, the word filter, spec 047). Cow names can repeat.
- **Moving:** a cow can move to another barn with an open stall, free. Its fed and milked state
  for today stays with it.
- **No selling cows** for now.

## Daisy McMoo (the user's character, 2026-12-19)

- Town grid line: "Sells cows, buys milk".
- Bio: "Daisy is a cheerful livestock dealer who knows every cow in Peachyville by name, birthday
  and favorite snack. She insists that happy cows produce happier milk and reads them bedtime
  stories whenever business is slow. Her favorite cow, Pudding, has been employee of the month for
  six consecutive years."
- Catchphrase: "Let's get a moo-ve on!"
- Greetings: "Well, hello there! Fancy a little moo in your life?" / "Welcome! The cows have been
  asking about you. Probably." / "Come on in! Everything here is udderly delightful."
- Cow bought: "Congratulations on your new moo-mate! Give her plenty of snacks and tell her I said
  hello."
- Milk sold: "That's moo-velous milk! Your cows must be living the good life."
- Barns full: "You're fresh out of moo-room! Pay Walter a visit and get another barn built."
- Free pail: "Every farmer needs a trusty milk pail. This one's on me!"
- Cow names: Buttercup, Moo Moo, Pudding, Biscuit, Mochi, Clover, Bessie, Waffles, Peaches, Muffin,
  Bluebell, Marshmallow, Milky Way, Cookie, Mabel, Sprinkles, Toffee, Nibbles, Pancake, Pickles,
  Dottie, Butterscotch, Truffle, Honeybun, Moochi, Pebbles, Dumpling, Custard, Tater Tot, Moolinda.
- Art (delivered): person-daisy, animal-cow, item-milk-pail, item-feed, item-milk, barn-trough-full.

## Rules (approved 2026-12-19)

1. **Days:** "last night" is the player's own calendar (spec 019). Sleeping marks every cow in a
   barn with a full trough as fed for the new day, and empties those troughs. A cow bought today
   can be milked tomorrow if its trough is filled tonight.
2. **The 50% roll:** a d100, 51 or more gives 1 Milk (like the other gathers); energy is spent
   either way, and the cow counts as milked for the day. No monster roll while milking.
3. **Filling** a trough that's already full is refused ("Already full"); feed comes from the Bag.
4. **A barn's page:** each stall shows the cow's picture and name (or "Empty stall"), and whether
   it's been milked today; tapping a cow opens a sheet with Milk, Rename and Move. The trough
   shows Full or Empty with a Fill button.
5. **Feed** is bought with the − / + picker like seeds; the cow and the Milk pail one at a time.
6. **Bag:** Milk and Feed in a new "Animals" group; the Milk pail in Tools. Cows are not Bag
   items; they live in barns.
7. **Data:** a `cows` table (id, farm, barn, stall, name, fed day, milked day) and a trough
   column per barn; old pages never read them.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET/POST | `/api/v1/me/daisy`, `/sales`, `/purchases` | as other shops | as other shops | as other shops |
| GET | `/api/v1/me/barns` | | stalls now hold cows `{ id, name, fed, milkedToday }`; `trough` 1 when full | |
| POST | `/api/v1/me/cows` | `{}` | 201 barns + `items` + `cow` | 409 `no_barn`, `barns_full`, `not_enough_gold` |
| POST | `/api/v1/me/cows/names` | `{ cowId, name }` | barns | 400 `invalid_name`, 404 |
| POST | `/api/v1/me/cows/moves` | `{ cowId, barn }` | barns | 400 same barn, 404, 409 `barns_full` |
| POST | `/api/v1/me/cows/milkings` | `{ cowId }` or `{ barn }` | barns + `stats`, `items`, `milked: [{ cowId, milk }]` | 400, 404, 409 `no_milk_pail`, `already_milked`, `too_tired` |
| POST | `/api/v1/me/barns/troughs` | `{ barn }` | barns + `stats`, `items` | 404, 409 `already_full`, `no_feed`, `too_tired` |

Migration 0014 (applied live 2026-12-19 before the code): `cows` (one per stall, unique) and
`troughs`. Sleeping feeds the cows by full troughs and empties them in the same batch.

## Acceptance criteria

- [x] AC-1: Daisy McMoo is a town tile after Walter; her shop gives a free Milk pail, sells feed
  for 1 Gold and buys milk for 20; her cows section sells a cow for 250 Gold into the first open
  stall with a random name, greyed with why (no barn, full, Gold).
- [x] AC-2: Filling a trough takes 1 feed and 1 energy; sleeping feeds every cow in a barn with a
  full trough and empties it.
- [x] AC-3: Milking takes the pail and 1 energy, once a day; a fed cow gives milk on a d100 of 51+,
  an unfed cow never; Milk all milks the barn's cows as far as energy goes; two taps milk once.
- [x] AC-4: Cows can be renamed (spec 047's rules; names repeat) and moved to another barn's first
  open stall, keeping fed and milked.
- [x] AC-5: Milk and Feed are in the Bag's Animals group; the Milk pail in Tools.

Tests: `backend/tests/game/livestock.test.ts`, `backend/tests/routes/livestock.test.ts`,
`frontend/tests/livestock.test.tsx`.

## Notes from building

- Buying a cow has no confirm (not asked for); Daisy's line and a toast follow. Easy to add.
- Daisy's shop words: her milk-sold line is said after a sale, her catchphrase "Let's get a moo-ve
  on!" shows when you have no milk, and her free-pail line after taking the pail.
