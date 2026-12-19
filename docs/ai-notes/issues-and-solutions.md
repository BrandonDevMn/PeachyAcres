# Issues and solutions

## 2026-12-19: carpenter-and-barns "the cost and what you have" can time out under full load

- **Problem:** in a full `npm run test:coverage` run, this frontend test failed once (it waits on
  several screens and a confirm); alone, and on the next full run, it passed.
- **What to do:** rerun before chasing it. If it fails twice in a row, it's real. If it keeps
  flaking, give its waits a longer timeout rather than skipping it.

## Applying a migration to the live database from the sandbox (2026-12-19)

- Use `mcp__Cloudflare__execute` (ToolSearch "select:mcp__Cloudflare__execute"), POST
  `/accounts/{account}/d1/database/{db}/query` with `{ sql }`. Send **one statement per call**;
  drop the comments and `--> statement-breakpoint` lines. Then insert the file name into
  `d1_migrations` and read the tables back. Full steps: handoff.md "Deploying".

## A CHECK constraint can't be relaxed in place (2026-12-19)

- SQLite has no `ALTER ... DROP CONSTRAINT`; changing `field_slots`' `CHECK (slot BETWEEN 1 AND
  10)` means rebuilding the table, which breaks the add-first, remove-later rule. Add a new table
  instead (`plot_slots` for plots 2+). Check constraints before designing a migration.

## New fetches on shared screens break many frontend tests (2026-12-19)

- The test fake servers throw on unknown URLs. When the Crossroads or Farm page starts reading a
  new endpoint, either make the read fail quietly (`.catch(() => {})`, as the mailbox count,
  barns and coops reads do) or add it to the fakes (`tests/helpers/fakePlots.ts` for plots).

## Checking a Cloudflare deploy from the sandbox

- The sandbox cannot reach `workers.dev`, so the live site cannot be opened from here.
- Pushing to `main` starts a Workers Build (about 2 to 3 minutes, queued first). Check it with
  the Cloudflare connector tool `mcp__Cloudflare__execute` (load it with ToolSearch):
  `GET /accounts/{account_id}/builds/workers/{build_script_tag}/builds?per_page=1`, then read
  `status`, `build_outcome` and `build_trigger_metadata.commit_hash`. Success is
  `status: "stopped"` with `build_outcome: "success"`.
  Account id `40b8194799ec216fe6625eb6b8432a08`; Worker build tag
  `937c6f64357b4c8ebec2cff4c798869d`. Both are identifiers, not secrets.
- The build runs the typecheck and the full test suite with coverage, so a failing test blocks
  the deploy. Docs-only pushes also trigger a build.

## The shell's working directory drifts

- Bash calls can start in `frontend/` or `/home/claude` after earlier `cd` commands. Use
  absolute paths (`/home/claude/peachyacres/...`) or start every command with
  `cd /home/claude/peachyacres`. A relative `src/...` path once wrote to the wrong place.

## jsdom and the page location

- Tests that need a different host name use `vi.stubGlobal("location", { ...window.location,
  hostname })`. jsdom's default host is `localhost`, which the install gate skips on purpose.

Tooling and environment problems, newest first. For game bugs see [bugs.md](bugs.md).

## Service worker bundle must stay import-free

- `frontend/dist/sw.js` must have no `import`: anything it shares with the page becomes a shared
  chunk. That's why the icon cache name comes from a Vite `define` (`__ICON_CACHE__`) instead of
  importing `build-info.ts`. Check after a build: `grep -c import frontend/dist/sw.js` is 0.
- Cloudflare's build sets `WORKERS_CI_COMMIT_SHA` for the tests too, so the icon cache name is
  `peachy-icons-<commit>` there; tests must not expect "dev".

## Tests must not assume the build stamp

- Cloudflare's build writes the real stamp into `backend/src/shared/build-info.ts` *before* the
  typecheck and tests run. A test that expected "Development build" passed locally and failed the
  deploy (2026-12-18, commit f0ff707; the live site stayed on the old build). Assert against
  `formatStamp(BUILD_INFO)`, never a fixed value. To check locally like Cloudflare does:
  `WORKERS_CI=1 WORKERS_CI_COMMIT_SHA=feedbeef node scripts/write-build-info.mjs`, run the tests,
  then `git checkout backend/src/shared/build-info.ts`.

## Looking at a screen from the sandbox

- Google Chrome is at `/usr/bin/google-chrome` and Python Playwright is installed. Serve
  `frontend/dist` with a tiny Python server that fakes the `/api/*` answers, open it on
  `localhost` (skips the install gate) at 440 x 956, and screenshot. Script used for spec 003:
  `/home/claude/preview/serve_010.py` (not in the repo; easy to rewrite). Since spec 011 the fake
  API must answer the `/api/v1/...` addresses.

## Testing passkeys without a phone

- `backend/tests/auth/soft-passkey.ts` builds real WebAuthn answers (ES256 key from WebCrypto,
  CBOR via `isoCBOR` from `@simplewebauthn/server/helpers`, DER signature), so the server's
  checks run for real in the Workers test runtime.
- Check that a test fails for the right reason: the first "challenge used once" test passed even
  with single use broken, because a duplicate farm id and the passkey counter also rejected the
  replay. The fixed test signs a fresh answer to the same challenge and checks the row is gone.

## Applying a migration to the live D1 from the sandbox

- Run the SQL through the Cloudflare connector (`POST /accounts/{id}/d1/database/{db}/query`) and
  in the same call `INSERT INTO d1_migrations (name) VALUES ('<file>.sql')`. Done for
  `0002_passkey_auth.sql` on 2026-12-18. Database id `925d34c6-b9f6-4aa4-8f76-fd7539ff40ee`.
- `wrangler deploy --dry-run` works offline for checking the bundle; it complains about
  `sparrow.cloudflare.com` (telemetry), which is harmless.

## Python scripts that read and write the same file

- `open(p,'w').write(open(p).read()...)` empties the file: write mode truncates it before the
  read runs. It emptied `frontend/src/version.ts` once (2026-12-18); the tests caught it. Read
  into a variable first, then write.

## Python one-liners that read and write the same file

- `open(p,'w').write(open(p).read()...)` empties the file: the write mode truncates it before
  the read runs. It emptied `frontend/src/version.ts` once (2026-12-18); the tests caught it.
  Read into a variable first, then write.

## Vite 8: building a service worker as a second entry

- **Goal:** serve the worker at exactly `/sw.js`, unhashed, with no imports.
- **Fix:** `build.rollupOptions.input` with `main` (index.html) and `sw` (`src/sw/worker.ts`),
  and `output.entryFileNames` returning `sw.js` for the `sw` chunk. The sw must only import
  code it alone uses, or the bundler may split a shared chunk and `sw.js` will import it.
  After a build, check `frontend/dist/sw.js` has no `import` statements.
- The Worker config sends only `/api/*` to the Worker first, so `/sw.js` and
  `/manifest.json` are served as static assets (verified locally with `wrangler dev`).

## Testing browser-only code in jsdom

- `new Request(url, { mode: "navigate" })` throws. Create the request, then
  `Object.defineProperty(req, "mode", { value: "navigate" })` (see `tests/helpers/fakeCaches.ts`).
- `navigator.standalone` does not exist in jsdom, so `vi.spyOn(navigator, "standalone", "get")`
  fails. Use `Object.defineProperty`, then `Reflect.deleteProperty` afterwards.
- `matchMedia` does not exist in jsdom. Stub it with `vi.stubGlobal` and unstub afterwards.
- `window.location.reload()` logs "not implemented" in jsdom. Silence `console.error` in the
  one test that calls it.
- Test files that read repo files (manifest, index.html) need `"node"` in the `types` list of
  `frontend/tsconfig.json`.

## Stray local `wrangler dev` processes

- Starting `wrangler dev` in the background with `( ... & echo $! )` records the wrong pid.
  Find it with `pgrep -fa "wrangler dev|workerd"` and stop it by pid when finished.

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
