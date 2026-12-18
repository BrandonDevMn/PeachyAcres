# 013 Rate limits

**Status:** Built (2026-12-18)
**Last updated:** 2026-12-18

## Goal

Stop one device from flooding the server (for example by asking for names or starting sign-ins
over and over), before real players arrive. Normal players never notice.

## Decided with the user (2026-12-18)

- Add limits now.
- Signed-in requests are limited **per farm** (no personal data).
- Sign-in requests, which come before we know who it is, are limited **per IP address**. The
  address is only counted by Cloudflare's rate limiter for a minute and is **never stored** by the
  game (spec 002's no-personal-data rule).

## Rules

1. **Tool.** Cloudflare's Workers rate limiting (a binding in `backend/wrangler.jsonc`), counting
   over 60 seconds. Its counts are approximate and per Cloudflare location, which is fine here.
2. **Limits** (per 60 seconds):

   | Limit | Applies to | Key | Allowed |
   | ----- | ---------- | --- | ------- |
   | Sign-in | `/api/v1/auth/*` | IP address | 20 requests |
   | Player | `/api/v1/me` and everything under it | farm id | 120 requests |
   | Names | the two `name-suggestion` endpoints | farm id | 30 requests |

   Health and version are not limited. A name suggestion counts against both Player and Names.
3. **Over the limit:** 429 with the error shape from spec 011: code `rate_limited`, message "Too
   many requests. Wait a minute and try again.", and a `Retry-After: 60` header. Nothing else
   happens (no data changes).
4. **In the app:** a 429 shows "Slow down a little." / "Too many requests. Wait a minute and try
   again." with a "Try again" button, instead of "Can't reach the farm".
5. **No personal data stored:** the IP address is only passed to the rate limiter as a key. It is
   never written to the database or to logs by the game.
6. **Spec 011 changes (additive):** status 429 and the code `rate_limited` join its lists.

## Edge cases

- Many players behind one network address (a school, a phone carrier) share the sign-in limit.
  20 per minute is generous for real sign-ins (each takes 2 requests).
- If the rate limiter is unavailable, requests go through (the game stays playable).

## Acceptance criteria

- [x] AC-1: Over 20 sign-in requests a minute from one address get 429 `rate_limited` with
      `Retry-After: 60`; another address is not affected.
- [x] AC-2: Over 120 requests a minute for one farm under `/api/v1/me` get 429; another farm is
      not affected.
- [x] AC-3: Over 30 name suggestions a minute for one farm get 429.
- [x] AC-4: Health and version are never limited.
- [x] AC-5: The app shows the slow-down screen on 429, and "Try again" retries.
- [x] AC-6: No IP address is written to the database.

Tests: `backend/tests/routes/rate-limits.test.ts`, `frontend/tests/rate-limits.test.tsx`. Code:
`backend/src/http/rate-limit.ts` (the limiters are passed into `createApp`, so tests count exactly
instead of on Cloudflare's wall-clock windows; a test checks `wrangler.jsonc` has the same numbers).

## Notes

- A request with no `CF-Connecting-IP` header is not counted for sign-in. Cloudflare always sets it,
  so this only happens in local development and tests.
- A request without a valid session gets 401 before the per-farm count.

## Open questions

None. The numbers and wording were confirmed at approval.
