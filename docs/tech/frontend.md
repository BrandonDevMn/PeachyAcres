# Frontend

Rule prefix: `FE` · Code: `frontend/src/main.tsx`, `src/App.tsx`, `src/api.ts`, `src/pwa/`,
`src/sw/`, `public/manifest.json`, `index.html` · Map: [codebase-map.md](codebase-map.md)

React + Vite + TypeScript + Tailwind v4, built into `frontend/dist` and served by the Worker. The
game is a Progressive Web App played installed on the user's iPhone 17 Pro Max (440 × 956 points,
3×). This doc is the platform underneath every screen: installing, the page lock, the service
worker, talking to the server, build stamps, and the test gotchas. How screens look:
[`ux/`](../INDEX.md).

## Installed app

- **FE-1** The manifest (`public/manifest.json`, served as JSON) has `display: standalone`, the
  name "Peachy Acres", either orientation (LAYOUT-2), terracotta `theme_color` and `background_color`
  (#c4552f), and 192 and 512 pixel icons including a maskable one. `id` and `start_url` are `/`.
  *Why:* iOS identifies the installed app by them; changing either makes a new app.
- **FE-2** `index.html` sets `viewport-fit=cover`, no pinch zoom, the theme colour, the Apple
  touch icon (180 × 180), `apple-mobile-web-app-capable` and a `black-translucent` status bar.
- **FE-3** The install gate (`InstallGate`, `src/pwa/install.ts`): a phone (a coarse pointer and
  a short side of 600 points or less) that isn't running the installed app sees only the "Peachy
  Acres plays as an app" page with steps for its phone (iPhone, or Android unless the browser
  says iPhone/iPad/iPod), with the app icon above the headline as decoration. The game doesn't
  mount, so no API requests are made. Installed means `display-mode: standalone` or Safari's
  `navigator.standalone`. Desktops are never gated; only localhost skips the gate.
- **FE-5** (device) Opened from the Home Screen: no Safari bars, nothing under the Dynamic Island
  or home indicator, no accidental zoom, and the game reaches the bottom of the screen with no
  strip under the footer (FE-21).
- **FE-6** The app icon comes from `frontend/art/peach-icon-source.png` via
  `scripts/make-icons.py` (the maskable one shrinks the peach to 75%); launch images for each
  iPhone size are in `public/launch/`. Keep file names and sizes. iOS keeps an old Home Screen
  icon until the app is removed and added again.

(FE-4 is retired: sideways phones were asked to turn back. LAYOUT-2 replaces it.)

## The page is locked

- **FE-7** `html` is `overflow: hidden`; `body` is `position: fixed; inset: 0; overflow: hidden;
  overscroll-behavior: none`. The page itself never scrolls, stretches or bounces; only `<main>`
  scrolls, with overscroll contained. The top bar never scrolls with it.
  *Why:* iOS rubber-banded the whole game with only `overscroll-behavior` set.
- **FE-8** The app shell and the install page are pinned to the web view's four edges
  (`fixed inset-0`) and never get a height of their own (no `dvh`, `vh` or chain of percentage
  heights). Anywhere but on an upright phone the game is in a scaled frame, with a farm behind it (LAYOUT-1, SHELL-23).
  *Why:* sizing the shell to the screen made it taller than the installed web view and cut off
  the bottom. The page grows instead (FE-21), and the shell follows it.
- **FE-21** In the installed app (`display-mode` standalone or fullscreen), `html` has
  `min-height: min(100lvh, calc(100% + env(safe-area-inset-top)))`: the screen's full height.
  *Why:* with a `black-translucent` status bar iOS starts the app one status bar short (62 points
  on the user's phone) and leaves a strip at the bottom, unless the page is as tall as the screen
  (WebKit 301108, issue 001). `100lvh` is only the cap: plain `100lvh` could scroll the page.
- **FE-9** In the installed app, `html` and `body` are terracotta (`--color-peach-600`); browser
  tabs and desktops keep cream, which a farm covers around the frame (SHELL-23).
  *Why:* if iOS still leaves a strip under the web view (FE-21, issue 001), it matches the top.
- **FE-10** Safe areas come from `env(safe-area-inset-*)`, never hard-coded, through `--safe-top` and `--safe-bottom` (0 inside a frame, [layouts.md](../ux/layouts.md)): the strip or the
  scrim behind the clock is the top inset's height (SHELL-16), and the footer bar sits above the bottom one (SHELL-4).
- **FE-11** Every control is at least 44 × 44 points (solitaire's overlapped cards aside, SOLI-3); no hover-only interactions; text inputs use
  at least 16 px text (so iOS doesn't zoom on focus); no text selection on game UI.

## Service worker (`src/sw/`, served unhashed at `/sw.js`)

- **FE-12** Never handles `/api/*`, non-GET or other-origin requests. Pages are network first,
  falling back to the cached app shell (`/`); built assets (hashed), icons, scenes, sounds, location
  banners and `/backdrops/` are cache first; other files (the manifest) are network first with the cache as fallback. Failed responses are never
  cached, and neither is a page answered in place of a built asset, icon or scene; a cached one is
  ignored. On activate it deletes every other cache and takes control of open pages.
  *Why:* mid-release the server can answer a new file's name with the game page and a 200
  (single-page fallback); kept as the stylesheet, it leaves the game unstyled on every open.
- **FE-13** Game state is never cached or played offline. With no connection the app shows
  "Can't reach the farm" with a Try again button, and the places that need no server ([offline.md](../ux/offline.md)).
- **FE-14** The game never offers an update by itself. A new version is loaded when the game is closed and opened again
  (pages are network first, FE-12), or by the Updater (MISC-7), which downloads the new worker, tells it to take over and
  reloads once it has. The very first install never reloads.
  *Why no banner:* the user's choice (2026-12-23). FE-16 still covers a page too old to work.

## Talking to the server (`src/api.ts`)

- **FE-15** Every call goes through `apiFetch`: it prefixes `/api/v1` and sends
  `X-Peachy-Build: <commit>`, keeping other headers.
- **FE-16** A 426 throws `ClientOutdatedError` and the whole app shows "A new version of Peachy
  Acres is ready." with Reload, over anything else, offline included.
- **FE-17** A 429 throws `RateLimitedError` and the app shows "Slow down a little." / "Too many
  requests. Wait a minute and try again." with Try again, instead of "Can't reach the farm". The
  reload screen still wins over it.
- **FE-18** A 401 shows the sign-in screen.

## Build stamps

- **FE-19** Cloudflare's build writes the time and commit (`WORKERS_CI_COMMIT_SHA`) into
  `backend/src/shared/build-info.ts` (`scripts/write-build-info.mjs`) before building, so page
  and server carry the same stamp; local builds leave it alone and show "Development build". The
  Updater shows both stamps; when they differ, the phone runs an old cached page.
  *Why not version numbers:* a hand-bumped "v0.14" was easy to forget; the stamp is automatic.
- **FE-20** The service worker's icon cache is named after the commit (`peachy-icons-<commit>`),
  via a Vite `define` (`__ICON_CACHE__`), not an import.

## Gotchas

- **`sw.js` must have no `import`.** Anything it shares with the page becomes a shared chunk it
  imports. It's a second Vite entry (`build.rollupOptions.input`, `entryFileNames` returning
  `sw.js`). After a build, `grep -c import frontend/dist/sw.js` must print 0.
- **Fake servers in tests throw on unknown URLs.** A new fetch at game start (SHELL-10) or on a
  shared screen (Farm) breaks many tests unless it fails quietly (`.catch(() => {})`) or the fakes learn it
  (`tests/helpers/fakePlots.ts` answers `/me/plots`).
- **Tests must not assume the build stamp or cache name**: Cloudflare sets them before tests run.
- **jsdom:** `new Request(url, { mode: "navigate" })` throws (create it, then
  `Object.defineProperty` the mode); `navigator.standalone` and `matchMedia` don't exist (define or
  stub, then remove); `location.reload()` logs "not implemented"; a different host name needs
  `vi.stubGlobal("location", { ...window.location, hostname })` (jsdom's is `localhost`, which skips
  the gate). Test files that read repo files need `"node"` in `tsconfig.json` types.
- **A CSS test only shows the lock is in the code.** iOS behaviour needs a screen recording from
  the phone. If the page ever bounces again, the next step is a `touchmove` handler that blocks
  drags starting outside the content area.
- **`carpenter-and-barns` "the cost and what you have"** failed once under a loaded full run and
  passed alone and on reruns. Rerun before chasing it; if it fails twice in a row it's real; give
  its waits a longer timeout rather than skipping it.
- **Looking at a screen from the sandbox:** Chrome is at `/usr/bin/google-chrome` with Python
  Playwright. Serve `frontend/dist` with a small Python server that fakes the `/api/v1/...` answers,
  open it on `localhost` at 440 × 956, and screenshot.
- **Python that reads and writes the same file:** `open(p,'w').write(open(p).read()...)` empties
  it (write mode truncates first). Read into a variable, then write.
- **The shell's working directory drifts.** Use absolute paths or start with
  `cd /home/claude/peachyacres`.
- **`.npmrc`** is a leftover local file the sandbox won't delete; it's in `.gitignore`.

## Ideas / not now

- Push notifications get their own change when wanted (since 2026-12-18).
