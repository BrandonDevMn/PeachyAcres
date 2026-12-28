# Backend

Rule prefix: `BE` · Code: `backend/src/index.ts` (`createApp`), `src/http/`, `src/auth/`,
`src/shared/types.ts` · Map: [codebase-map.md](codebase-map.md)

Hono on one Cloudflare Worker, D1 (SQLite) through Drizzle. The server holds every game rule;
the page only shows state and sends actions. This doc is the API contract, how players are kept
apart, rate limits, sign-in, and the gotchas that cost time.

## API shape

- **BE-1** Every endpoint is under `/api/v1`. Anything else under `/api` answers 404 with the
  error shape. `GET /api/v1/health` (`{ ok, db }`) and `GET /api/v1/version` (the build stamp)
  need no session.
- **BE-2** Nouns, not actions: the signed-in player's things live under `/api/v1/me`
  (`/me/character`, `/me/farm`, `/me/inventory`, …; `DELETE /api/v1/me` erases the account).
  Name suggestions are GETs. The passkey endpoints keep the usual action names:
  `POST /api/v1/auth/{register,login}/{options,verify}`.
- **BE-3** Status codes: 200 read or update, 201 created, 204 deleted (no body), 400 bad input,
  401 not signed in, 403 another website (BE-14), 404 not found, 409 conflict, 426 app too old,
  429 too many requests (BE-16), 503 temporarily unavailable.
- **BE-4** One error shape: `{ "error": { "code", "message" } }`, plus extra fields where useful
  (a name conflict adds `suggestion`). Always built with `apiError()` (`src/http/errors.ts`).
  `code` is stable and for the app; every code is in the `ErrorCode` type in
  `src/shared/types.ts`. `message` is for people and may change.
- **BE-5** Every API answer has `Cache-Control: no-store`, errors included.
- **BE-6** (manual) Request and response types live in `src/shared/` and are imported by both
  sides. The page sends `X-Peachy-Build` on every call (frontend.md); the server could answer
  426 `client_outdated` to force a reload, but doesn't yet: it's the switch for a future breaking
  change.

## Compatibility (installed apps run old pages until they reload)

- **BE-7** (manual) Within v1, only add: new endpoints, new optional request fields, new
  response fields. Never remove or rename a field, change its type, meaning or values, or make an
  optional field required.
  *Why:* an installed app keeps running its old page; anything it relies on must keep working.
- **BE-8** (manual) A breaking change needs a change file, `/api/v2`, and a written decision on
  how long v1 stays.
- **BE-9** (manual) Database changes in two releases: first add (new tables, nullable columns)
  in a release that works with old and new code; remove only in a later one. Never rename a
  column in place. Migrations go live before the code (DEPLOY-5, DEPLOY-6).
- **BE-10** (manual) Every endpoint has a test that pins its response shape.

## Players are kept apart

- **BE-11** The player is the session cookie's farm and nothing else. No endpoint takes a farm,
  character or session id from its address, query or body.
- **BE-24** Guilds are the one exception (GUILD-3, GUILD-8, GUILD-9): members of the same guild can read
  each other's profile and share its chest. Every call under `/me/guilds` first checks that the
  session's farm is in the guild it names, and names other members by their membership's id, never
  their farm. `tests/routes/guilds.test.ts` covers both.
- **BE-25** The other exception is a passkey's own farmers (ACCOUNT-20): `/me/farmers/switches` names one
  by id, and the server only accepts a farm of the session's own account. Farms of one account share
  `farms.account_id`; null means the farm is an account of one. The session is still on one farm, so
  every other call knows only that one.
- **BE-26** Rooms are another (ROOM-14): a host gets the name, look and connection details of whoever joins their room, and a friend the host's. Every call
  under `/me/room` works only on the room the session's farm is in, and names others by their seat's id, never their farm.
- **BE-12** Every `/api/v1/me` endpoint has a case in `tests/routes/player-isolation.test.ts`:
  two players with everything set up; A's call leaves all of B's rows unchanged and A's answer
  holds nothing of B's (each case also slips B's id into the query and body). A watchdog test
  compares `app.routes` with the cases and fails when a route has none.
- **BE-13** New tables go into that test's `TABLES` list, into `tests/routes/health.test.ts`,
  and into account deletion (`src/routes/account.ts`).
- **BE-14** Same-site check (`src/http/same-site.ts`, on `/api/*`): a POST, PUT, PATCH or DELETE
  whose `Origin` isn't the game's own address (the live site, or localhost in development)
  answers 403 `forbidden_origin` and changes nothing. No `Origin` is let through; GETs are never
  refused.
  *Why:* browsers always send `Origin` on changes, so an attack through a player's browser
  carries one; a script without `Origin` has no player's cookie.

## Rate limits (`src/http/rate-limit.ts`)

- **BE-15** Cloudflare rate-limit bindings count over `RATE_PERIOD_SECONDS`. A request with no
  valid session counts against its IP address, `RATE_LIMITS.signedOut`: sign-in, health, version,
  the blessing, unknown addresses and every 401 share it. A signed-in one counts against the
  passkey's account, `RATE_LIMITS.player`, which all its farmers share. The two name suggestions
  and joining a guild or a room by code also count against `RATE_LIMITS.names`, per account. Sign-in
  (`/api/v1/auth/*`) always counts against the address. Requests refused by BE-14 aren't counted.
  *Why per account:* four farmers on one passkey would otherwise be four limits. Opening the game
  and signing in uses about 4 requests, so several people can share an address.
- **BE-16** Over a limit: 429 `rate_limited` with `Retry-After: 60`, and nothing changes.
- **BE-17** A failing or missing limiter lets requests through, so the game stays playable.
  The limiters are an argument of `createApp`, so tests count exactly instead of on wall-clock
  minutes; `wrangler.jsonc` must carry the same numbers (a test checks).
- **BE-18** The IP address is only a limiter key, and is never written to the logs. The one exception, the user's (2026-12-26): the details two phones leave
  for each other to connect in a room (`room_seats.offer`, `answer`) hold theirs. They're erased as soon as the phones connect or give up, are never
  given out after `balance.rooms.detailsMinutes`, and any that a phone left behind go with the next call about any room. Only the host's phone and that
  friend's phone get them.
  *Why not a cleanup job:* the user accepts a rare leftover rather than more load on the server.

## Sign-in and sessions (`src/auth/`)

- **BE-19** Passkeys only (`@simplewebauthn/server`): discoverable credentials, `none`
  attestation, user verification preferred, labelled `PASSKEY_LABEL`, one passkey per account (up to
  `balance.account.maxFarmers` farms). `passkeys.farm_id` is the farmer it opens.
  No email, password, guest or Apple/Google sign-in, and no recovery: a player who loses every
  device with their passkey loses their farms.
  *Why:* the user wants no personal data stored and nothing to set up.
- **BE-20** The server makes each challenge (`auth_challenges`), accepts it once, for its own
  kind (register or login), within `CHALLENGE_TTL_MS`. The passkey must belong to this site:
  `LIVE_SITE` on the live Worker; localhost only when `ALLOW_LOCALHOST=true` (`npm run dev`).
- **BE-21** (manual) The game stays on `peachyacres.2cgyzybd7r.workers.dev` for good.
  *Why:* passkeys are tied to the domain; moving would lock every player out.
- **BE-22** Stored per farm: a random id, the account's id, creation time, and when it was last
  played once its session moves on or logs out (ADMIN-3); per passkey: credential id, public
  key, signature counter, creation time; per session: only the SHA-256 of the token. Nothing
  personal (a test checks the columns).
- **BE-23** The session cookie (`SESSION_COOKIE`) is `HttpOnly`, `Secure`, `SameSite=Lax`, lasts
  `SESSION_TTL_MS` and is pushed back to that on every visit. Routes that need a player use
  `requireSession`; without a valid session they answer 401 `not_signed_in`.

## Gotchas

- **Solitaire's endpoints are only for older pages** (`POST /me/casino/solitaire` and `/wins`, the `solitaire_games` table): the game is on the
  phone, and its wins go to `POST /me/solitaire/wins` and `solitaire_wins` (SOLI-17). Remove them, the table and their two numbers in `balance.casino` together in a later release (BE-9).
- **`mini_rounds` is unused** (mini games once paid out finds, in beta). Only deleting a farm still clears it. Drop the table and that line together in a later release (BE-9).
- **Money and items move in one D1 batch**, with a condition on every statement; later
  statements check a *mark* (a random token the first wrote) so two taps at once never charge
  twice. Examples: `routes/field.ts`, `routes/barns.ts`, `routes/merchant.ts`.
- **In a batch that takes items, delete the emptied stacks before subtracting.**
  Subtract-then-delete once removed a whole stack.
- **A tool's wear is part of the action** (`routes/tools.ts`): `needTool` finds the one in use, the
  action's first condition includes `hasUses`, `wear` takes the uses and `breakIfSpent` goes last. For an
  action with no mark of its own, `wearFirst` runs first and leaves one (`worn`).
- **`routes/convert.ts` runs on every `/me` call** and does nothing for a farmer already converted (PLAYER-17, AVATAR-27). Once every farmer in
  `characters` has `energy_x10` = 1 and `clothed` = 1 it can go, in a later release. Rolling the code back past change 173 leaves converted farmers with ten
  times the energy at the old costs: fix forward, or divide them back by hand.
- **Tests' Bags have no starter clothes**: a trigger in `tests/apply-migrations.ts` takes them out, so a test about something else can compare a whole Bag.
  A test about clothes calls `wearClothes()` first.
- **SQLite can't change a CHECK constraint** without rebuilding the table, which breaks BE-9.
  Check constraints before designing a migration; add a table instead (`plot_slots` exists
  because `field_slots` has `CHECK (slot BETWEEN 1 AND 10)`).
- **Dice come from `randomInt`** passed into `createApp`, so tests pick them (`picks(...)` in
  `tests/helpers/session.ts`). Battles have their own stream (the 4th argument).
- **Tests that need a certain battle** use `putInBattle` in the same file; the game starts one only by delving (COMBAT-1).
- **The test clock `NOW`** (`tests/helpers/session.ts`) is 11 December 2026, so December's
  blessing applies: milk, egg and dog rolls succeed from 41, not 51. Tests that need the usual roll
  use a November clock; tests about a month set their own clock.
- **Backend tests run in the Workers runtime** against a real local D1
  (`@cloudflare/vitest-plugin`; import `env` from `cloudflare:workers`, `applyD1Migrations` from
  `cloudflare:test`). Coverage must use istanbul (V8 coverage doesn't work there).
- **`schema.ts` function coverage:** Drizzle's `.references(() => …)` callbacks only run when
  called; `tests/db/schema.test.ts` calls them. Don't exclude the file.
- **Testing passkeys without a phone:** `tests/auth/soft-passkey.ts` signs real WebAuthn answers.
  Make sure a test fails for the right reason: an early "challenge used once" test passed with
  single use broken, because other checks also rejected the replay.
- **`wrangler dev` needs `frontend/dist`** to exist (run `npm run build` first). Stop it when done:
  `pgrep -fa "wrangler dev|workerd"`, then kill by pid.

## Ideas / not now

- A second passkey per account (open since 2026-12-18).
