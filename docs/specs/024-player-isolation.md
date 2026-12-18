# 024 Player isolation and cross-site protection

**Status:** Built (2026-12-18)
**Last updated:** 2026-12-18

## Goal

Make sure, with tests, that one player can never read or change another player's data, and add
a second guard against other websites sending requests with a player's cookie.

## Decided with the user (2026-12-18)

- The user asked how players are kept apart. Today the server works out the player only from the
  session cookie, and no endpoint takes a player id from the request. The user approved adding:
  1. tests that prove two players can't touch each other's data, on every endpoint;
  2. a check that refuses changes coming from other websites.

## Rules

1. **Who you are comes only from the session.** Every endpoint under `/api/v1/me` acts on the
   farm of the session cookie, and on nothing else. No endpoint takes a farm, character or session
   id in its address, query or body. (A rule for future endpoints too.)
2. **Isolation tests.** For every endpoint under `/api/v1/me`, a test sets up two players, A and
   B, each with a character, a farm, items, energy and a date. A then calls the endpoint (reads
   and changes, including deleting their account). The test checks that A's answer contains
   nothing of B's, and that every row of B's in every table is unchanged.
3. **A test that guards the rule.** A test lists every route the API has and fails if a route
   under `/api/v1/me` has no isolation test. So a new endpoint can't skip it.
4. **Same-site check.** For every request to `/api/*` that can change something (POST, PUT,
   PATCH, DELETE): if the browser sent an `Origin` header and it isn't the game's own address
   (`https://peachyacres.2cgyzybd7r.workers.dev`, or the localhost addresses in local
   development), the server answers 403 `forbidden_origin` ("Requests must come from Peachy
   Acres.") and does nothing. Reads (GET) are not affected.
5. **No `Origin` header is allowed through.** Browsers always send `Origin` on changes, so any
   attack from another website through a player's browser carries one. A request with no `Origin`
   (a script, not a browser) has no player's cookie unless the player gave it away.
6. **Spec 011 changes (additive):** status 403 and the code `forbidden_origin` join its lists.

## Data

None.

## API

No new endpoints. Any change request may now answer 403 `forbidden_origin` (rule 4).

## UI

None. The real app always sends its own address, so players never see the 403.

## Edge cases

- The installed app and Safari both send the game's own address as `Origin`: allowed.
- Passkey sign-in (`/api/v1/auth/*`) is covered by the same-site check too; the passkey itself
  already checks the address separately (spec 002).
- If the game ever moves to a new address, rule 4's list moves with it (as the passkey list does).

## Acceptance criteria

- [x] AC-1: For every `/api/v1/me` endpoint, A's call leaves all of B's rows unchanged and A's
      answer has none of B's data.
- [x] AC-2: A test fails if any `/api/v1/me` route has no isolation test.
- [x] AC-3: A change request with another site's `Origin` gets 403 `forbidden_origin` and changes
      nothing; the game's own `Origin` and no `Origin` are allowed; GET is never refused.
- [x] AC-4: Spec 011 and CLAUDE.md list 403 `forbidden_origin` and rule 1.

Tests: `backend/tests/routes/player-isolation.test.ts` (each case also slips B's farm id into the
query and body, to show it is ignored). Code: `backend/src/http/same-site.ts`, mounted on
`/api/*` in `backend/src/index.ts`.

## Open questions

None.
