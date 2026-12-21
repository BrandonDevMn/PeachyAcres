# Deploying

Rule prefix: `DEPLOY` · Config: `backend/wrangler.jsonc` · Build stamp: `scripts/write-build-info.mjs`

How Peachy Acres gets from this repo to players. **A push to `main` is a release.**

## Live

| What | Value |
| ---- | ----- |
| Site | https://peachyacres.2cgyzybd7r.workers.dev (the sandbox can't open it; the user tests) |
| Repo | GitHub `BrandonDevMn/PeachyAcres`, branch `main` |
| Cloudflare account | `40b8194799ec216fe6625eb6b8432a08` (free plan) |
| Worker | `peachyacres` (must match `name` in `wrangler.jsonc`) |
| Workers Build tag | `937c6f64357b4c8ebec2cff4c798869d` |
| D1 database | `peachy-acres`, id `925d34c6-b9f6-4aa4-8f76-fd7539ff40ee`, bound as `DB` |
| Migrations applied live | Recorded in the live `d1_migrations` table; the deploy applies the rest (DEPLOY-5) |

These are identifiers, not secrets. There are no secrets yet; when there are, use
`npx wrangler secret put NAME` and a git-ignored `backend/.dev.vars`.

## Rules

- **DEPLOY-1** One Worker serves the API on `/api/*` and the built frontend (`frontend/dist`) as
  static assets, with single-page fallback. `/sw.js` and `/manifest.json` are static assets.
- **DEPLOY-2** (manual) Every push to `main` triggers Workers Builds: build command
  `npm run build && npm run typecheck && npm run test:coverage`, then deploy command
  `npm run deploy:ci` (root directory `/`). A failing test or a coverage drop stops the build
  before any migration runs, and the live game stays as it was. About 4 minutes.
- **DEPLOY-4** (manual) Before pushing a migration that adds a unique index or constraint over
  existing data, Claude checks the live data with a read-only query through the Cloudflare
  connector and puts the result in the commit message (0012 checked that farm names were already
  distinct). *Why:* the pipeline applies it unseen; a clash fails the release.
- **DEPLOY-5** `npm run deploy:ci` applies pending migrations to the live D1
  (`wrangler d1 migrations apply --remote`), then deploys the Worker, joined by `&&`: a failed
  migration stops the deploy. Migrations always go live before the code that needs them.
  *Why:* one release path for everyone (the user, Claude, ChatGPT), and nobody needs database
  credentials of their own to ship a schema change.
- **DEPLOY-6** (manual) Every migration must work with the code already live, since the old code
  runs on the new schema until the deploy finishes, and stays live if the deploy then fails:
  additive only, removals in a later release (BE rules in `backend.md`).
- **DEPLOY-7** (manual) Applying a migration by hand through the connector is for emergencies only
  (the pipeline is broken). Record it in `d1_migrations` in the same sitting (Gotchas), or the
  next deploy tries it again and fails. The user's choice, 2026-12-21.

(DEPLOY-3 is retired: migrations applied by hand before the push. DEPLOY-5 replaces it.)

## How to release (from the sandbox)

1. **Run the CI check locally** (it stamps the build like Cloudflare does):
   ```bash
   cd /home/claude/peachyacres
   WORKERS_CI=1 WORKERS_CI_COMMIT_SHA=feedbeef123 node scripts/write-build-info.mjs >/dev/null \
     && timeout 590 npm run test:coverage > /tmp/cov.log 2>&1; echo EXIT $?
   git checkout -q backend/src/shared/build-info.ts   # don't commit the fake stamp
   npm run typecheck
   ```
2. **New migration?** Commit it with the code; the deploy applies it (DEPLOY-5). Check that old
   code works on it (DEPLOY-6), and check live data first for a unique index (DEPLOY-4).
3. **Commit as Claude and push with a retry** (the proxy sometimes drops a push):
   ```bash
   git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -qm "Change 0NN: ..."
   for i in 1 2 3; do git -c push.negotiate=true push -q origin HEAD:main && break; sleep 5; done
   ```
4. **Check the build** with the same tool: GET
   `/accounts/40b8194799ec216fe6625eb6b8432a08/builds/workers/937c6f64357b4c8ebec2cff4c798869d/builds?per_page=1`.
   Success is `status: "stopped"`, `build_outcome: "success"` and your commit hash in
   `build_trigger_metadata.commit_hash`. After a migration, read back `d1_migrations` (POST
   `/accounts/40b8194799ec216fe6625eb6b8432a08/d1/database/925d34c6-b9f6-4aa4-8f76-fd7539ff40ee/query`
   with `{ "sql": "SELECT name FROM d1_migrations ORDER BY id" }`) to confirm it went live.

## Emergency: applying a migration by hand (DEPLOY-7)

Only when the pipeline itself is broken. With `mcp__Cloudflare__execute`, POST the query endpoint
above with `{ "sql": "..." }`, **one statement per call** (strip comments and
`--> statement-breakpoint` lines). Then `INSERT INTO d1_migrations (name) VALUES ('00NN_name.sql')`
and read back `sqlite_master` / `pragma_table_info` to confirm. (With wrangler signed in on a
machine: `npm run db:migrate:remote --workspace backend`, which records it itself.)

## Rollback

- **Code:** Cloudflare dashboard → Worker → Deployments → roll back, or `git revert` and push.
- **Data:** D1 Time Travel restores the database to an earlier point (7 days on the free plan).
  Check Cloudflare's docs for the exact command before relying on it.

## Gotchas

- **`wrangler login` doesn't work from the sandbox** (Cloudflare hosts are blocked and it needs a
  browser). Use the Cloudflare connector. wrangler's proxy errors for `workers.cloudflare.com` and
  `sparrow.cloudflare.com` are telemetry and harmless; `wrangler deploy --dry-run` works offline.
- **A migration applied through the API** must also be recorded in `d1_migrations`, or
  `wrangler d1 migrations apply` will try it again and fail.
- **The deploy command lives in two places**: the `deploy:ci` script in `package.json` (what runs)
  and the Workers Builds trigger, which only says `npm run deploy:ci`. Change the script, not the
  trigger. The build token ("peachyacres build token") needs D1 edit rights for the migration step.
- **Never edit an applied migration.** wrangler skips any file already named in `d1_migrations`,
  so the edit would never reach live and live would drift from the repo.
- **Tests must not assume the build stamp.** Cloudflare writes the real stamp into
  `backend/src/shared/build-info.ts` before the tests run; assert against
  `formatStamp(BUILD_INFO)`, never a fixed value. That's why step 1 fakes a stamp.
- **Workers Builds fails if the Worker name doesn't match** `name` in `wrangler.jsonc`. The
  database keeps its own name, `peachy-acres`.
- Docs-only pushes also trigger a build (watch paths aren't set).

## Cost

Free plan: 100,000 Worker requests a day (static files are free), D1 5 million rows read and
100,000 written a day. Past a limit, requests fail instead of charging. Workers Paid is $5 a
month. Checked 2026-12-18; verify on Cloudflare's pricing pages before relying on it.

## Ideas / not now

- A staging Worker, or preview builds for branches (open since 2026-12-18).
- Safety nets (backups beyond Time Travel, cost alerts, staging): none for now, the user's choice
  (2026-12-18).
- A custom domain is ruled out: passkeys are tied to the domain (BE-21).
