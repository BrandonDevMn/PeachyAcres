# 011 API rules

**Status:** Built (2026-12-18)
**Last updated:** 2026-12-18

## Goal

Make the game's API follow common REST conventions with a version in the address, consistent
errors, and written rules for keeping old copies of the app working. Move today's addresses to
the new shape in one go.

## Decided with the user (2026-12-18)

- The API gets a version: `/api/v1/...`.
- **Switch at once:** the old `/api/...` addresses stop working in the same release. An installed
  app still running the old page shows "Can't reach the farm" until it reloads.
- Rules for backwards compatibility are written down and followed from now on.

## Rules

1. **Version in the address.** Every endpoint is under `/api/v1`. Anything else under `/api` answers
   404 with the error shape below.
2. **Nouns, not actions.** The signed-in player's things live under `/api/v1/me`:

   | Today | v1 |
   | ----- | -- |
   | GET `/api/health` | GET `/api/v1/health` |
   | GET `/api/version` | GET `/api/v1/version` |
   | GET `/api/auth/me` | GET `/api/v1/me` |
   | POST `/api/auth/register/options` and `/verify` | POST `/api/v1/auth/register/options` and `/verify` (kept: the usual passkey shape) |
   | POST `/api/auth/login/options` and `/verify` | POST `/api/v1/auth/login/options` and `/verify` |
   | GET / POST `/api/character` | GET / POST `/api/v1/me/character` |
   | POST `/api/character/name` | GET `/api/v1/me/character/name-suggestion` |
   | GET / POST `/api/farm` | GET / POST `/api/v1/me/farm` |
   | POST `/api/farm/name` | GET `/api/v1/me/farm/name-suggestion` |
   | GET `/api/inventory` | GET `/api/v1/me/inventory` |
   | DELETE `/api/account` | DELETE `/api/v1/me` |

   Spec 010's profile change becomes PATCH `/api/v1/me/character`.
3. **Status codes.** 200 for reads and updates, 201 when something is created (character, farm,
   passkey sign-up), 204 with no body for DELETE `/api/v1/me`, 400 bad input, 401 not signed in, 404
   not found, 409 conflict, 403 from another website (spec 024), 426 app too old, 429 too many requests
   (spec 013), 503 temporarily unavailable.
4. **One error shape.** Every error is `{ "error": { "code": "...", "message": "..." } }`, plus
   extra fields where useful (a name conflict adds `suggestion`). `code` is stable and meant for the
   app; `message` is for people and may change. Codes: `not_found`, `bad_request`, `not_signed_in`,
   `invalid_name`, `invalid_icon`, `name_taken`, `already_exists`, `passkey_rejected`,
   `challenge_expired`, `no_free_name`, `client_outdated`,
   `rate_limited` (spec 013), `no_fishing_pole`, `too_tired` (spec 020),
   `out_of_season` (spec 021), `not_for_sale`, `not_enough` (spec 023), `forbidden_origin` (spec 024), `no_pickaxe` (spec 025), `already_have` (spec 027), `slot_taken`, `no_seed`, `no_watering_can`,
   `already_watered`, `not_ripe` (spec 029), `not_enough_gold` (spec 030).
5. **No caching.** Every `/api/v1` answer has `Cache-Control: no-store`.
6. **The app says which build it is.** Every request from the page carries `X-Peachy-Build: <commit>`
   (spec 009's stamp). If the server ever answers 426 `client_outdated`, the app shows "A new version
   of Peachy Acres is ready." with a Reload button. The server does not send 426 yet; the switch is
   there for future breaking changes.
7. **Shared types.** Every request and response shape lives in `backend/src/shared/` and is used by
   both sides, as today.

## Compatibility rules (from now on, added to CLAUDE.md)

1. **Within v1, only add.** New endpoints, new optional request fields and new response fields are
   fine. Never remove or rename a field, change its type or meaning, or make an optional field
   required.
2. **Breaking change = new version.** It needs a spec, `/api/v2`, and a decision written in that
   spec on how long v1 stays.
3. **Database changes in two steps.** First a release that adds (new tables, new nullable columns)
   and works with old and new code; removals only in a later release. Never rename a column in place.
4. **Migrations go live before the code that needs them**, and the old code must keep working
   against the migrated database.
5. **Tests guard the contract.** Each endpoint has a test that pins its response shape.

## Edge cases

- Installed apps on the old page break until reloaded (accepted by the user).
- The passkey endpoints keep their action names because that is how passkey sign-in is normally
  built; they still move under `/api/v1`.

## Acceptance criteria

- [x] AC-1: Every endpoint in the table answers under `/api/v1`; the old addresses answer 404 with
      the error shape.
- [x] AC-2: Name suggestions are GETs; DELETE `/api/v1/me` answers 204; creating answers 201.
- [x] AC-3: Every error has `error.code` and `error.message`; a name conflict adds `suggestion`.
- [x] AC-4: Every `/api/v1` answer has `Cache-Control: no-store`.
- [x] AC-5: The page sends `X-Peachy-Build` on every request, and a 426 shows the reload screen.
- [x] AC-6: The app works as before on the new addresses (all existing tests pass after the move).
- [x] AC-7: CLAUDE.md has the compatibility rules.

Tests: `backend/tests/routes/api-rules.test.ts`, `frontend/tests/api-rules.test.tsx`, plus every
endpoint's own tests on the new addresses. Error helper: `backend/src/http/errors.ts`. Client:
`apiFetch` in `frontend/src/api.ts`.

## Open questions

1. ~~Switch at once or keep old addresses~~ Answered 2026-12-18: switch at once.
2. **To confirm at approval:** the address table, the error codes, the reload wording.
