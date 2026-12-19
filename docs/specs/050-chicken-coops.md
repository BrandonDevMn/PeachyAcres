# 050 Chicken coops

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

> **Changed by 053** (2026-12-19): a fed chicken lays on 49% + the Ranching level; each chicken collected from gives 1 Ranching XP.

## Goal

Coops for chickens, following the barn pattern (specs 045 and 048): Walter builds them, Daisy sells
the chickens, chickens give eggs.

## Decided with the user (2026-12-19)

- **Walter McHammer builds coops.** Coop 1 costs 100 Oak Wood, 100 Stone and 100 Gold; each coop
  after doubles. **Coops count on their own** (separate from barns). No limit. A confirm first.
- **A coop has 4 slots and 1 trough.** The trough takes the same **Feed** (1 fills it, 1 energy)
  and feeds every chicken in the coop for the night; sleeping empties it.
- **Daisy McMoo sells chickens for 100 Gold** each, into the first open coop slot. **Eggs sell to
  Daisy for 10 Gold.**
- **Gathering eggs works like milking:** 1 energy, once a day per chicken, a fed chicken gives an
  egg half the time (d100 51+), an unfed one never. **It uses the Milk pail.** "Gather all" per coop.
- **Like cows:** random names (renamable, spec 047's rules, can repeat), move between coops with
  room, no selling chickens. The Farm's **Coops** row shows after Barns once you own a coop.

## Rules (approved 2026-12-19)

1. **Walter's page** gets a second card, "Build Coop N", the same as barns.
2. **Daisy's page** gets "A chicken · 100 Gold" next to the cow, greyed with why (no coop, full,
   Gold).
3. **A coop's page** matches a barn's: Gather all, 4 nest boxes (a chicken or "Empty nest"), the
   trough with Fill; tapping a chicken opens Gather, Rename and Move.
4. **Bag:** Eggs in the Animals group.
5. **Data:** a `coops` count per character, and chickens and coop troughs in their own tables
   (the cows' tables stay as they are).

## Art and names (the user's, delivered 2026-12-19)

- menu-coops, animal-chicken, item-egg, coop-nest, coop-trough, coop-trough-full.
- Chicken names: Nugget, Henrietta, Peep, Cluckles, Buttercup, Poppy, Biscuit, Mabel, Dottie,
  Sunny, Tilly, Clover, Rosie, Waffles, Maisie, Penny, Ginger, Marigold, Chickpea, Mochi,
  Honeycomb, Feather, Pip, Toffee, Dumpling, Peaches, Sprout, Bumble, Custard, Hattie.

## API

The barn pattern under new names (the barn and cow answers are unchanged):

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me/coops` | | `{ coops: [{ coop, nests: [chicken or null x4], trough }], nextCost }` | 404 |
| POST | `/api/v1/me/coops` | `{ coop }` | 201 + `items` | 400, 404, 409 `already_have`, `not_enough` |
| POST | `/api/v1/me/coops/troughs` | `{ coop }` | + `stats`, `items` | 404, 409 `already_full`, `no_feed`, `too_tired` |
| POST | `/api/v1/me/chickens` | `{}` | 201 + `items`, `chicken` | 409 `no_coop`, `coops_full`, `not_enough_gold` |
| POST | `/api/v1/me/chickens/names` | `{ chickenId, name }` | coops | 400, 404 |
| POST | `/api/v1/me/chickens/moves` | `{ chickenId, coop }` | coops | 400, 404, 409 `coops_full` |
| POST | `/api/v1/me/chickens/gatherings` | `{ chickenId }` or `{ coop }` | + `stats`, `items`, `gathered: [{ chickenId, egg }]` | 400, 404, 409 `no_milk_pail`, `already_gathered`, `too_tired` |

A chicken is `{ id, name, fed, gatheredToday }`. Migration 0016 (applied live 2026-12-19 before the
code): `characters.coops`, `coops_mark`, `chickens`, `coop_troughs`.

## Acceptance criteria

- [x] AC-1: Walter's page has a Coop card; Coop 1 costs 100 each on its own count, doubling, with
  a confirm; "Coop N built".
- [x] AC-2: Daisy's page sells chickens for 100 Gold into the first open nest, greyed with why;
  she buys eggs for 10.
- [x] AC-3: Filling a coop's trough (1 feed, 1 energy) feeds its chickens when you sleep (not the
  cows); gathering with the Milk pail gives an egg on 51+ if fed; Gather all per coop.
- [x] AC-4: Chickens can be renamed and moved between coops, keeping their state.
- [x] AC-5: The Farm's Coops row shows after Barns once you own a coop; eggs are in Animals.

Tests: `backend/tests/game/chicken-coops.test.ts`, `backend/tests/routes/chicken-coops.test.ts`,
`frontend/tests/chicken-coops.test.tsx`.

## Notes from building

- One description per building (`BARN`, `COOP` in backend/src/routes/barns.ts; `BARNS`, `COOPS`
  in frontend/src/components/BarnsScreen.tsx) drives both, so a third building is a third entry.
- Daisy has no line for chickens, so buying one says where it went ("Nugget moved into Coop 1.").
