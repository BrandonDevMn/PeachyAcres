# Issues and solutions

Tooling and environment problems, newest first. For game bugs see [bugs.md](bugs.md).

## Workers Builds fails: Worker name does not match

- **Cause:** the dashboard created the Worker as `peachyacres` (from the repo name) while
  `backend/wrangler.jsonc` said `peachy-acres`. Workers Builds requires them to match.
- **Fix (2026-12-18):** set `name` in `wrangler.jsonc` to `peachyacres`. The D1 database keeps
  the name `peachy-acres`; only the Worker name matters here.
- Check with the connector: list scripts (`GET /accounts/{id}/workers/scripts`) and compare.

## Cloudflare access from Claude's workspace

- `wrangler login` does not work from the sandbox: Cloudflare hosts are blocked by the
  network allowlist and the login needs a local browser.
- Use the Cloudflare connector instead (`mcp__Cloudflare__*` tools). `execute` runs JavaScript
  against the Cloudflare API with `cloudflare.request()`, and `search` finds endpoints.
- If a migration is applied through the API instead of wrangler, also create the
  `d1_migrations` table and insert the file name, or `wrangler d1 migrations apply` will try
  to run it again and fail. This was done for `0001_init.sql` on 2026-12-18.

## npm install fails: `Cannot read properties of null (reading 'edgesOut')`

- **When:** 2026-12-18, npm 10.9.9, Node 22, installing `vitest@4.1.x`.
- **Cause:** an npm resolver bug with the peer dependency set of Vitest 4.1.x. Reproduced
  with `vitest` alone in an empty folder.
- **Fix:** use Vitest 5 (`^5.1.0`), which installs cleanly. A temporary workaround was
  `--legacy-peer-deps`, but it is not needed.

## `@cloudflare/vitest-pool-workers` is deprecated

- **Fix:** use `@cloudflare/vitest-plugin` (`^1.13.0`), its renamed successor. It supports
  Vitest 4.1 and 5. Import `cloudflareTest` and `readD1Migrations` from it.
- Test code imports `env` from `cloudflare:workers` and `applyD1Migrations` from
  `cloudflare:test`.

## Backend coverage fails on `schema.ts` (functions below 90%)

- **Cause:** Drizzle `.references(() => players.id)` callbacks never run unless something
  calls them.
- **Fix:** `backend/tests/db/schema.test.ts` uses `getTableConfig()` and calls `fk.reference()`.
  Do not exclude the file.

## Backend coverage must use istanbul

- The Workers runtime cannot use V8 coverage. `backend/vitest.config.ts` sets
  `provider: "istanbul"` and the frontend uses `v8`.

## `tsc` error on `vitest.config.ts` ("No overload matches this call")

- **Cause:** passing an `async` function to `defineConfig` widened `provider` to `string`.
- **Fix:** use top-level `await` and pass a plain object.

## `wrangler dev` or tests need `frontend/dist` to exist

- `wrangler.jsonc` points `assets.directory` at `../frontend/dist`. Run
  `npm run build` first, or create the folder, or the Worker may fail to start.

## Shell blocked from deleting `.npmrc`

- The environment treats `.npmrc` as a sensitive file and blocked a command that removed it.
  A leftover `.npmrc` with `legacy-peer-deps=true` exists locally and is in `.gitignore`.
  It can be deleted by hand. Do not try to work around the block.

## wrangler prints proxy errors for `workers.cloudflare.com` and `sparrow.cloudflare.com`

- These are telemetry and update checks blocked by the sandbox network allowlist.
  They are harmless. Local dev still works.

## npm `postinstall` and dev servers in the sandbox

- Background processes are stopped a few minutes after a reply ends. Kill `wrangler dev`
  when done testing (`pkill -f "wrangler dev"; pkill -f workerd`).
