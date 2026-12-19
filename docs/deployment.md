# Deployment

How Peachy Acres gets from this repo to the internet. Parts marked **Decided** are settled.
Parts marked **Proposed** are Claude's suggestion and need the user's approval. Parts marked
**Open** are questions we still have to answer together.

## Target (Decided)

- **One Cloudflare Worker** named `peachyacres` serves everything: the API on `/api/*` and
  the built frontend (`frontend/dist`) as static assets. Single page app fallback is on.
- **One D1 database** named `peachy-acres`, bound to the Worker as `DB`.
- **Source of truth is GitHub**, branch `main`.
- Config lives in `backend/wrangler.jsonc`.

## Status (updated 2026-12-18)

- Cloudflare account connected to Claude through the Cloudflare connector (free plan).
- D1 database `peachy-acres` created, id `925d34c6-b9f6-4aa4-8f76-fd7539ff40ee`, and the id
  is in `backend/wrangler.jsonc`.
- Migration `0001_init.sql` applied to the remote database, and recorded in `d1_migrations`
  so `npm run db:migrate:remote` will not try to run it again.
- **Live:** the Worker `peachyacres` is deployed at https://peachyacres.2cgyzybd7r.workers.dev
  (free plan). GitHub is connected through Workers Builds, and the first build on commit
  `380e1ca` passed: build, typecheck, tests at 100% coverage, then deploy.
- Claude's workspace cannot reach `workers.dev` (blocked by the sandbox allowlist), so the
  live site must be checked by the user in a browser, or through Cloudflare's build logs.

## Automatic deploys (Decided 2026-12-18)

Cloudflare Workers Builds is connected to the GitHub repo, so every push to `main` builds,
tests, and deploys. **A push to `main` is a release.** Settings (Worker > Settings > Builds):

| Setting | Value |
| ------- | ----- |
| Git repository | `BrandonDevMn/PeachyAcres`, production branch `main` |
| Worker name | `peachyacres` (must match `name` in `backend/wrangler.jsonc` or the build fails). The D1 database is still named `peachy-acres`. |
| Root directory | `/` (the repo root, so the npm workspaces install from one place) |
| Build command | `npm run build && npm run typecheck && npm run test:coverage` |
| Deploy command | `npx wrangler deploy --config backend/wrangler.jsonc` |

- The build command is a gate: if typecheck, a test, or a coverage threshold fails, the deploy
  does not happen and the live game stays on the previous version.
- Optional: set build watch paths to `frontend/*`, `backend/*`, `package.json`, and
  `package-lock.json` so docs-only commits do not trigger a deploy.
- **Migrations are still manual.** Apply them to the live database before pushing code that
  needs a new table or column; pushing code that expects a column which does not exist yet will
  break the live game. From a machine with wrangler signed in: `npm run db:migrate:remote
  --workspace backend`. From the sandbox (how 0009 to 0016 were applied): run each statement
  through the Cloudflare API's D1 query endpoint, then record the file in `d1_migrations`. The
  exact steps are in `docs/ai-notes/handoff.md` ("Deploying"). Applied live: 0001 to 0016.
- Failed builds show up as a check on the commit in GitHub, and in the Worker's Builds page.
- Verified: every push since 2026-12-18 has built and deployed this way (about 4 minutes).

## One-time setup (Proposed)

1. Log in: `npx wrangler login`
2. Create the database: `npx wrangler d1 create peachy-acres`
3. Copy the printed `database_id` into `backend/wrangler.jsonc`
   (it currently holds a placeholder of all zeros) and commit it. The id is not a secret.
4. Apply migrations to the remote database: `npm run db:migrate:remote`
5. First deploy: `npm run deploy`

After step 5 the game is live at `https://peachyacres.<account-subdomain>.workers.dev`.
(This one-time setup is already done; kept for reference. See Status above.)

## Every release (Proposed)

Always in this order, because a new Worker may expect new tables:

1. `npm run typecheck`
2. `npm run test:coverage`. Do not deploy if this fails.
3. `npm run db:migrate:remote`. Only needed when `backend/migrations/` has new files.
4. `npm run deploy`. This builds the frontend, then runs `wrangler deploy`.
5. Smoke test: open the site, and `curl https://<your-url>/api/health` should return
   `{"ok":true,"db":true}`.

Note: `npm run deploy` does **not** apply migrations. Step 3 is separate on purpose so a
schema change is a deliberate action.

## Migrations rules

- Create a new file in `backend/migrations/` for every schema change. Never edit one that
  has been applied anywhere.
- Test locally first: `npm run db:migrate:local`.
- D1 migrations are not automatically reversible. Prefer additive changes (new column or
  table) and avoid destructive ones until we have a backup habit.

## Rollback (Proposed)

- **Code:** in the Cloudflare dashboard, open the Worker, go to Deployments, and roll back to
  the previous version. Or `git revert` the bad commit and redeploy.
- **Data:** D1 has Time Travel, which can restore the database to an earlier point in time:
  the last 7 days on the Free plan, 30 days on Workers Paid. Use it if a bad migration or bug
  corrupts data. Check the current Cloudflare docs for the exact command before relying on it.

## Cost (checked 2026-12-18, verify before relying on it)

- **Free plan, $0:** 100,000 Worker requests per day, and requests for the static game files
  are free and unlimited, so only API calls count. D1 allows 5 million rows read and
  100,000 rows written per day, with 5 GB total storage (500 MB per database). Past a daily
  limit, requests fail with errors instead of charging. Limits reset at 00:00 UTC.
- **Workers Paid, $5 per month minimum:** includes 10 million requests per month and
  50 million D1 rows written per month, then small overage charges (D1 writes are
  $1 per million rows). Raises the D1 database size limit to 10 GB.
- A custom domain is the only other likely cost, roughly $10 to $15 per year.
- Expect $0 until real traffic arrives, then $5 per month for a long time.
  Sources: Cloudflare Workers and D1 pricing pages.

## Secrets and config (Proposed)

- No secrets exist yet. When login is added, set them with `npx wrangler secret put NAME`
  for production, and use `backend/.dev.vars` locally. `.dev.vars` is git-ignored.
- Never commit tokens, keys, or `.dev.vars`.

## Open questions

1. ~~Manual or automatic deploys?~~ Decided: automatic, through Workers Builds (see above).
   Open follow-up: do we want a staging Worker, or Preview builds for non-`main` branches,
   so not every change goes straight to players?
2. **Staging environment?** One live environment is simplest. A second Worker and database
   for staging costs nothing extra but doubles the setup.
3. **Custom domain?** Start on `workers.dev`, or buy a domain now?
4. **Who owns the Cloudflare account?** Personal account is fine for now; flag if that changes.
5. **Backups.** Do we want a scheduled D1 export, or rely on Time Travel?
6. **Cost guardrails.** The free tier should cover early play. Do we want billing alerts set up
   before sharing the link?
