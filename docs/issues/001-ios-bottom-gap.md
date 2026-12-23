# 001 iOS bottom gap in the installed app

**Status:** Solved 2026-12-23 by change 105, confirmed by the user's screenshot: the footer sits 62 points
lower and reaches the bottom of the screen. The page (`html`) is as tall as the screen in the installed app
(FE-21), so iOS gives the game the whole screen.

- **Why it works:** other installed apps with the same status bar had the same gap (WebKit
  301108), and this rule closed it in an iOS 26.2 simulator (frappe-ui pull request 1284). It
  works with our `overflow: hidden` on `html` too (FE-7).
- **Why v0.02 failed:** it made the shell taller, not the page, so iOS still drew only the short area.
- **The strip measured 96 points on 2026-12-22 and 23:** 62 from iOS, plus the footer's 34 points of
  home-indicator padding, which commit 4c1ade7 had turned terracotta. Change 105 made that cream again.
- **If the strip ever comes back:** if it's 62 points, the page didn't grow: check which `display-mode`
  the phone reports. Undo with `git revert` if anything is cut off or the page scrolls.

Everything below is the history from 2026-12-18.

**Earlier status:** Solved 2026-12-18 by a workaround: the strip is coloured peach (spec 001 AC-17), and
the user confirmed on the iPhone that it looks right. iOS still ends the web view above the screen
bottom; we stopped fighting that. Earlier status: open, **parked by the user on 2026-12-18** ("ditch the bottom bar for now and move on,
we'll come back to it"). The bottom menu was removed in v0.04 (spec 001, AC-16). Do not work on
this again until the user brings it back. The height readout (AC-15) was removed in v0.09 to make
room for the menu top bar; bring back `frontend/src/pwa/viewport.ts` from git history (commit
8800fe4) when this issue is picked up again.
**Rules:** `docs/tech/frontend.md` FE-5, FE-8, FE-9.
**Device:** the user's iPhone 17 Pro Max, iOS 26, game installed to the Home Screen with
"Open as Web App" on. Claude cannot see the phone: the user sends screenshots.

## Start here (next steps)

1. **Done in v0.03 (2026-12-18):** AC-14 reverted, test first. The shell is `fixed inset-0`
   with no inline height again. Waiting for the user's screenshot to confirm the Farm button is
   back (expected: same as v0.01, menu visible, cream strip below it).
2. (merged into 1)
3. Then make the strip under the menu look intentional instead of broken. Try these one at a
   time, each as a small build with a new version number, and ask the user for a screenshot of
   the whole screen after each (see "Candidate fixes").
4. Remove the temporary readout (AC-15) once solved. Keep the version number.

## What we see (facts from the device)

- The web view in the installed app is **894 points tall**, but the screen is **956**.
  The readout in v0.02 printed `h894 s956 b34`: window height 894, screen height 956, bottom
  safe-area inset 34. The 62 points below the web view show a cream color.
- The top is fine: the peach header reaches the very top, under the clock and Dynamic Island.
- Not caused by caching: the version stamp showed the phone had the latest build each time.
- Not caused by bouncing: the page no longer bounces (that was a separate bug, fixed with the
  page lock in AC-11), and the strip is there at rest.
- v0.01 (shell pinned `fixed inset-0`): menu bar visible, white, ending at 894 points, with the
  home-indicator padding (34 points of white) inside it and a 62 point cream strip below.
- v0.02 (shell given an inline `height: 956px`): the shell is taller than the web view, so the
  menu bar is cut off. Only the 34 points of white safe-area padding show above the strip.

**2026-12-18:** the user chose to fill the strip with peach (spec 001 AC-17): `html`/`body` peach in
installed mode, and the manifest `background_color` peach. Waiting for a screenshot. iOS draws a
light fade behind the status bar at the top; the user chose to leave it (web pages can't remove it).

## What we tried

| Build | Change | Result |
| ----- | ------ | ------ |
| v0 (spec 001) | `h-dvh` on the shell, `overscroll-behavior: none` | Whole page rubber-banded (separate bug, fixed) and the strip showed. |
| after AC-11 | html and body locked, shell `h-full` | Bounce gone, strip stayed. |
| v0.01 (AC-12) | shell `fixed inset-0`, removed percentage heights | Strip stayed. Menu visible. |
| v0.02 (AC-14, AC-15) | shell height = max(window height, screen height) on installed phones, plus readout | Strip stayed, menu cut off. Proved the web view itself is 894 tall. |
| v0.03 | AC-14 reverted: shell `fixed inset-0`, no inline height. Readout kept. | Farm button back. Strip still about 62 points. **Readout now `h956 s956 b34`**, not `h894` as in v0.02. |
| v0.04 | Bottom menu removed (parked). | Strip should now be the same cream as the content. |

**v0.03 fact, unexplained:** `innerHeight` read 956 this time, yet the `fixed inset-0` shell still
ended about 62 points short (menu bottom at about 894 of 956 on the screenshot). So "the web view is
894 tall" is not proven: iOS may size fixed elements to a shorter area than the page (see the
Safari 26.1 note), or `innerHeight` may differ between launches. When we come back: print the
shell's measured height and `visualViewport.height` in the readout, and give `html`/`body` a
different color from the cream to see whether the strip belongs to our page.

## What research says (not verified on this phone)

Found by web search on 2026-12-18. Treat as leads, not facts.

- A reference page on iOS PWA tab bars describes exactly these numbers for an iPhone Pro Max:
  screen 956, `innerHeight` 894, so **62 points are managed by iOS below the web view**; 34 of
  those are the home-indicator safe area, and the other 28 cannot be reached with CSS. It also
  says `env(safe-area-inset-bottom)` can double count if used as a spacer in standalone mode.
  Source: https://jb-private-dashboard.pages.dev/ios-pwa-tab-bar-guide (a single, unofficial
  page).
- WebKit bug 237961: with `viewport-fit=cover` in standalone mode, bottom gaps appear even with
  `position: fixed; top: 0; bottom: 0`, `100vh`, `100%` and `-webkit-fill-available`. The poster
  found no CSS combination that fills the screen. https://bugs.webkit.org/show_bug.cgi?id=237961
- WebKit bug 254868 says in standalone mode `vh` (not `svh`) includes the safe area.
  https://www2.webkit.org/show_bug.cgi?id=254868
- WebKit bug 316008: `100vh` and `lvh` are wrong in standalone apps that were installed without
  `apple-mobile-web-app-status-bar-style` set, and stay wrong until the app is deleted and
  reinstalled. We do set `black-translucent`, but if the first install was before that tag
  existed, a reinstall may matter. https://bugs.webkit.org/show_bug.cgi?id=316008
- Several iOS 26 reports of viewport regressions and bottom gaps (Apple forums thread 799216,
  WebKit bugs 301108, 301994, 306465). Safari 26.1 release notes mention a fixed bottom gap on
  viewport-sized fixed containers.

## Candidate fixes, in the order to try

1. **Revert AC-14** and accept that the web view is 894 points. Make the area below look
   intentional: set `html` and `body` background to white (the menu bar color) so the strip
   reads as a continuation of the menu, or change the manifest `background_color` and the
   `theme-color` to match. Check which color actually shows in the strip (it looked like the
   cream page color, so probably `html` background or the manifest `background_color`).
2. **Re-check the menu padding.** The menu has 34 points of bottom padding from
   `env(safe-area-inset-bottom)`. If the web view already ends above the home indicator, that
   padding is wasted space. Try a smaller or zero value in installed mode and compare.
3. **Try `100vh` for the shell height in installed mode** (WebKit 254868 says it includes the
   safe area). Measure with the readout first.
4. **Delete and reinstall the app** after any meta tag change (WebKit 316008). Ask the user to
   do this and say which tag changed.
5. If nothing works, accept the strip and design around it, and say so in the spec.

The device readout format is `h<window> s<screen> b<safe bottom>` (AC-15). Keep it until solved.
Because Claude cannot see the phone, ship a measurement with every guess.

## How to check

- Run all tests with coverage: `npm run test:coverage` at the repo root (expects 100% frontend
  and backend). The tests can only check what the code asks for, never what iOS does.
- Push to `main`. Cloudflare builds and deploys in about 2 to 3 minutes. Check the result with
  the Cloudflare connector (see `docs/tech/deploy.md`).
- The user closes the installed app, opens it until the top bar shows the new version number
  (it can take two launches), and sends a screenshot of the whole screen. Compare the bottom of
  the screen and the readout numbers.

## Open questions for the user

- Which iOS version exactly (Settings, General, About)? Was the app first installed before the
  `apple-mobile-web-app-status-bar-style` tag existed? (Relevant to WebKit 316008.)
