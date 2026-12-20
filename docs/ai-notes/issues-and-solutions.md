# Issues and solutions

## 2026-12-19: carpenter-and-barns "the cost and what you have" can time out under full load

- **Problem:** in a full `npm run test:coverage` run, this frontend test failed once (it waits on
  several screens and a confirm); alone, and on the next full run, it passed.
- **What to do:** rerun before chasing it. If it fails twice in a row, it's real. If it keeps
  flaking, give its waits a longer timeout rather than skipping it.

## New fetches on shared screens break many frontend tests (2026-12-19)

- The test fake servers throw on unknown URLs. When the Crossroads or Farm page starts reading a
  new endpoint, either make the read fail quietly (`.catch(() => {})`, as the mailbox count,
  barns and coops reads do) or add it to the fakes (`tests/helpers/fakePlots.ts` for plots).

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

## Looking at a screen from the sandbox

- Google Chrome is at `/usr/bin/google-chrome` and Python Playwright is installed. Serve
  `frontend/dist` with a tiny Python server that fakes the `/api/*` answers, open it on
  `localhost` (skips the install gate) at 440 x 956, and screenshot. Script used for spec 003:
  `/home/claude/preview/serve_010.py` (not in the repo; easy to rewrite). Since spec 011 the fake
  API must answer the `/api/v1/...` addresses.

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

## npm install fails: `Cannot read properties of null (reading 'edgesOut')`

- **When:** 2026-12-18, npm 10.9.9, Node 22, installing `vitest@4.1.x`.
- **Cause:** an npm resolver bug with the peer dependency set of Vitest 4.1.x. Reproduced
  with `vitest` alone in an empty folder.
- **Fix:** use Vitest 5 (`^5.1.0`), which installs cleanly. A temporary workaround was
  `--legacy-peer-deps`, but it is not needed.

## `tsc` error on `vitest.config.ts` ("No overload matches this call")

- **Cause:** passing an `async` function to `defineConfig` widened `provider` to `string`.
- **Fix:** use top-level `await` and pass a plain object.

## Shell blocked from deleting `.npmrc`

- The environment treats `.npmrc` as a sensitive file and blocked a command that removed it.
  A leftover `.npmrc` with `legacy-peer-deps=true` exists locally and is in `.gitignore`.
  It can be deleted by hand. Do not try to work around the block.

## npm `postinstall` and dev servers in the sandbox

- Background processes are stopped a few minutes after a reply ends. Kill `wrangler dev`
  when done testing (`pkill -f "wrangler dev"; pkill -f workerd`).
