# 045 The carpenter and barns

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

> **Changed by 056** (2026-12-19): Walter also builds dog beds (50 Oak Wood + 50 Gold, doubling).

## Goal

A carpenter in Peachyville builds barns. Barns get their own menu on the farm, like Plots. Each
barn has 4 stalls and a feeding trough; animals and feed come in a later spec.

## Decided with the user (2026-12-19)

- **The carpenter is Walter McHammer** (the user's character). His page builds barns.
- **Barn 1 costs 100 Oak Wood, 100 Stone and 100 Gold.** Each barn after doubles all three
  (200/200/200, 400/400/400 ...). **No limit.**
- **A confirm first:** "Build Barn 1 for 100 Oak Wood, 100 Stone and 100 Gold?"
- **Players start with no barn.** The Farm's **Barns** row is hidden until the first barn.
- **A barn's page** shows 4 empty stalls and "Feeding trough: empty", with a note that animals
  are coming soon.

## Walter McHammer (the user's character, 2026-12-19)

- Town grid line: "Builds barns for your farm".
- Bio: "Walter is a good-natured carpenter who believes anything can be fixed with a hammer, a few
  nails and a cup of tea. He insists on giving every barn he builds a name and quietly wishes it
  good luck before leaving. His own garden shed has been under construction for eleven years."
- Greetings: "Well, knock on wood! Look who's here!" / "Fancy a barn? I've got just the boards for
  it." / "Measure twice, build once, tea whenever!"
- After building: "Nailed it! Your new barn is ready. I've already wished it good luck!"
- Can't afford: "We're a few planks short of a barn, I'm afraid. Come back when you've gathered a
  bit more!"
- Art (delivered): person-walter, menu-barns, barn-stall, barn-trough.

## Rules (approved 2026-12-19)

1. **Where:** the carpenter is a tile in Peachyville; Barns sits on the Farm page after Plots.
2. **Building** takes the wood, stone and Gold and adds the barn in one step; short of any of
   them, the button is greyed with what's missing ("You need 40 more Stone"). A repeated tap
   builds one barn and charges once (the request names the barn, like plots).
3. **Barns menu:** "Barn 1", "Barn 2" ... each with "0 of 4 stalls" for now; a barn's page is
   titled "Barn 2" and goes back to Barns.
4. **Data:** a `barns` count per character (0 to start). Stalls and the trough get their own
   tables when animals are designed.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me/barns` | | 200 `{ barns: [{ barn, stalls: [null x4], trough: 0 }], nextCost }` | 404 no character |
| POST | `/api/v1/me/barns` | `{ barn }` (the next one) | 201 the same + `items` | 400, 404, 409 `already_have`, `not_enough` ("You need 40 more Stone, 100 more Gold.") |

Migration 0013 (applied live 2026-12-19 before the code): `characters.barns` (0 for everyone) and
`characters.barns_mark` (the build batch's mark).

## Acceptance criteria

- [x] AC-1: Walter McHammer is a town tile after Bonnie, with his bio, greeting and art.
- [x] AC-2: Barn N costs 100 × 2^(N − 1) each of Oak Wood, Stone and Gold, no limit; building takes
  all three and adds the barn together, after a confirm; a repeated tap builds one and charges once.
- [x] AC-3: Short of anything, Build is greyed, each cost says what's missing, and Walter says his
  short line; the server refuses with what's missing.
- [x] AC-4: The Farm's Barns row appears after Plots once you have a barn; Barns lists "Barn N ·
  0 of 4 stalls"; a barn's page shows 4 empty stalls, an empty trough and "Animals are coming soon."

Tests: `backend/tests/game/carpenter-and-barns.test.ts`, `backend/tests/routes/carpenter-and-barns.test.ts`,
`frontend/tests/carpenter-and-barns.test.tsx`.
