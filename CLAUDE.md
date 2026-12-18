# Peachy Acres: working agreement

A menu-based farming RPG (Farm RPG / Stardew style) that runs in the browser on Cloudflare.
Read this file at the start of every session. These rules are not optional.

## Memory: `docs/ai-notes/`

Do not use Claude's memory feature. Everything worth remembering goes in `docs/ai-notes/`.
Read it at the start of every session and update it often, in the same commit as the work:

- `how-we-work.md`: preferences and working agreements
- `decisions.md`: choices we made and why
- `issues-and-solutions.md`: tooling problems and what fixed them
- `bugs.md`: game bugs, with cause, test, and fix
- `handoff.md`: where the project stands and what to do next (read this first)

Open problems that span sessions live in `docs/issues/` (one file each, index in
`docs/issues/README.md`). **At the start of every session, read `docs/ai-notes/handoff.md`,
the rest of `docs/ai-notes/`, and every open issue in `docs/issues/`**, then tell the user in
one or two sentences where things stand. At the end of a session, update `handoff.md` and any
issue you worked on.

Specs are written together with the user. Never invent game rules and treat them as decided.

## Stack

- **Frontend** (`frontend/`): React + Vite + TypeScript + Tailwind CSS. Tests in `frontend/tests`.
- **Backend** (`backend/`): Hono on Cloudflare Workers, D1 (SQLite) with Drizzle. Tests in `backend/tests`.
- **Deploy**: one Worker serves the API and the built frontend (`frontend/dist`) as static assets.
- **Tests**: Vitest in both packages. Backend tests run in the Workers runtime with a real local D1.
- **Docs**: `docs/`. Specs live in `docs/specs/` and are the source of truth.

## Architecture rules

- All game rules live on the server. The browser only displays state and sends actions
  ("plant", "sell"). Never trust the client for prices, timers, drops, or XP.
- Pure game logic (grow times, prices, XP, drops) goes in `backend/src/game/` as plain
  functions with no I/O, so it is trivial to test. Routes call into it.
- Do not tick crops with timers or loops. Store timestamps (for example `planted_at`) and
  compute state when asked. Always pass "now" in as a parameter so tests can control time.
- Shared request/response types live in `backend/src/shared/` and are imported by the frontend.

## API rules (docs/specs/011-api-rules.md)

- Every endpoint lives under `/api/v1`; the signed-in player's things under `/api/v1/me`.
- The player is the session cookie's farm, and nothing else: never take a farm, character or
  session id from the address, query or body. Every new `/api/v1/me` endpoint gets a case in
  `backend/tests/routes/player-isolation.test.ts` (a test fails until it does). Spec 024.
- Errors are always `{ "error": { "code", "message" } }` with a stable `code`. Use `apiError()`.
- 200 read/update, 201 created, 204 deleted, 400/401/403/404/409/426/429/503 as in the spec.
  Changes from another website's Origin get 403 `forbidden_origin` (spec 024).
- Every API answer is `Cache-Control: no-store`. The page sends `X-Peachy-Build` on every call
  (via `apiFetch`); a 426 shows the reload screen, a 429 the slow-down screen (spec 013).
- Request and response types live in `backend/src/shared/` and are used by both sides.

## Backwards compatibility (installed apps run old pages until they reload)

1. Within v1, only add: new endpoints, new optional request fields, new response fields. Never
   remove or rename a field, change its type or meaning, or make an optional field required.
2. A breaking change needs a spec, `/api/v2`, and a written decision on how long v1 stays.
3. Database changes in two steps: first add (new tables, nullable columns) in a release that works
   with old and new code; remove only in a later release. Never rename a column in place.
4. Apply migrations before the code that needs them; old code must keep working on the new schema.
5. Every endpoint has a test that pins its response shape.

## Feature workflow

1. The user asks for a feature.
2. Add or update the spec in `docs/specs/` and review it against the existing specs.
   The spec stays **Draft** until the user approves it.
3. Push back. Ask questions, gather context, point out conflicts and edge cases.
   Do not write code before the spec is approved.
4. Run the full test suite to confirm we start from green.
5. Write the tests, then make the code changes.
6. Rerun the full suite with coverage. Report the results.

## Bug workflow (test-driven)

1. Find the cause.
2. Update the spec if it was unclear or wrong.
3. Write a test that reproduces the bug. Run it and watch it fail.
4. Apply the fix.
5. Rerun the tests. The new test passes and nothing else broke.

Never fix a bug without a failing test first.

## Spec rules

- Format and status legend: `docs/specs/README.md`. Template: `docs/specs/TEMPLATE.md`.
- Never change a game rule in code without changing the spec first.
- Name test files after the spec they cover (`farming.test.ts` for `001-farming.md`).
  Every acceptance criterion maps to at least one test.

## Coverage

Thresholds are enforced in each package's `vitest.config.ts`, so a drop fails the build.

- `backend/src/game/**`: 100%.
- Everything else, frontend and backend: 90% or higher.

Never lower a threshold or exclude a file to make coverage pass. Write the test instead.

## Commands

```bash
npm install
npm run dev              # API on :8787, web on :5173
npm test                 # all tests
npm run test:coverage    # all tests with coverage thresholds
npm run typecheck
npm run deploy
```

## Conventions

- TypeScript strict mode everywhere. No `any` without a comment explaining why.
- Database changes go through a new migration in `backend/migrations/`. Never edit an
  applied migration.
- Keep commits small and tied to one spec or one bug.
