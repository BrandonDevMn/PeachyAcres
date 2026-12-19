# 001 Mobile layout and PWA

**Status:** Built (bottom gap solved by a workaround, issue 001; AC-9 on-device checklist pending)
**Last updated:** 2026-12-18
**Tests:** `frontend/tests/mobile-pwa/` and `frontend/tests/App.test.tsx`

> Approved by the user on 2026-12-18. Facts come from research (listed under Background).


> **Changed:** Spec 031 (2026-12-19): the installed app's bottom strip (AC-17) is now the tab bar's cream (`--color-card`) instead of peach, and the top safe area is a terracotta strip. The palette (decision 5) is spec 031's.

## Goal

The game feels like a native app on the user's iPhone 17 Pro Max: fills the screen, respects
the Dynamic Island and home indicator, opens from a Home Screen icon with no Safari bars,
and loads fast. It is a Progressive Web App (PWA) served by the existing Cloudflare Worker.

## Background (researched 2026-12-18)

- **iPhone 17 Pro Max:** 440 x 956 CSS points, 3x scale (1320 x 2868 pixels), 6.9 inch screen.
  Safe-area insets differ by model and orientation, so read them with
  `env(safe-area-inset-*)` and never hard-code them.
- **iOS has no install prompt.** There is no install button and no `beforeinstallprompt`.
  The player installs through Safari: Share, then Add to Home Screen.
- **iOS 26 and later:** every site added to the Home Screen opens as a web app by default,
  with an "Open as Web App" switch the player can turn off. The manifest is still needed for
  name, icons, and start URL, and older iOS versions (16.4 to 18) need `display: standalone`.
- **iOS only supports `display: standalone`** from the manifest (not `minimal-ui` or others).
- **Web Push** works for Home Screen web apps since iOS 16.4, only after the player taps a
  subscribe button inside the installed app. Not available in a normal Safari tab.
- **Identity:** iOS identifies the installed app by its manifest `id` or `start_url`.
  Changing either later makes a new app with new permissions and a new push subscription.
- **Storage** for the installed app can be separate from Safari. Whether the login carries
  over must be tested on a real device.

## Rules

1. **Layout.** Portrait, designed at 440 x 956 points first. Works down to 375 points wide
   (small iPhones) without horizontal scrolling. Desktop browsers show the same layout
   centered in a phone-width column.
2. **Safe areas.** `viewport-fit=cover` and `env(safe-area-inset-*)` padding on the top bar and
   the bottom of the content area so nothing sits under the Dynamic Island or home indicator.
3. **Touch.** Every tappable control is at least 44 x 44 points. No hover-only interactions.
   Primary actions sit in the lower half of the screen, in thumb reach on a 6.9 inch phone.
4. **Display.** No pinch zoom, no double-tap zoom, no text selection on game UI. The page
   itself never scrolls, stretches, or bounces, so the game feels like a native iOS app: the
   top bar stays fixed to the top edge, and only the content area below it scrolls (with its normal iOS stretch at the ends of long content, contained so it never
   drags the rest of the page along). Form inputs use at least 16 px text so
   iOS does not auto-zoom on focus.
5. **Manifest.** `display: standalone`, name "Peachy Acres", short name, theme and
   background colors, start URL `/`, and a stable `id`. Icons: 180 x 180 Apple touch icon,
   plus 192 and 512 pixel icons including a maskable version.
6. **Service worker.** Caches the app shell (HTML, JS, CSS, icons) so the game opens
   instantly. Game state is never cached or played offline; all rules stay on the server.
7. **Offline.** When there is no connection the app opens and shows a friendly "can't reach
   the farm" screen with a retry button, instead of a browser error page.
8. **Updates.** When a new version is deployed, the app picks it up on the next launch and
   tells the player when a reload is needed.
9. **Install gate.** On a phone that is not running the game as an installed app, the whole
   screen is an "Install to play" page with steps (see "PWA-only gate" below). It replaces the
   old dismissible install hint.
10. **Version number.** ~~Retired 2026-12-18 by spec 009: build stamps on the Info page replace
    version numbers.~~ The plain top bar (sign-in, setup and offline screens) shows the game
    version next to the title; menu screens do not (spec 005, v0.10), as "v" and two
    decimals (it started at v0.01 and was v0.02 with the height diagnostic, v0.03 after reverting AC-14, v0.04 without the bottom menu, v0.05 with the new icon, v0.06 with passkey sign-in, v0.07 with character creation, v0.08 with farm setup, v0.09 with the Crossroads, v0.10 without the version in the menu bar, v0.11 with the player page, v0.12 with Peachyville, v0.13 with the back row, v0.14 with the inventory). It exists so a screenshot always says which build the phone
    is running. The number lives in one place, `frontend/src/version.ts`, and is changed by
    hand. (Requested by the user 2026-12-18.)

## Data

None. No database changes.

## API

None. No new endpoints.

## UI

- App shell: top bar (under the Dynamic Island) and main content. No bottom menu for now:
  the user removed it on 2026-12-18 while the iOS bottom gap is unsolved
  (`docs/issues/001-ios-bottom-gap.md`). Menus come back with later specs.
- Offline screen.
- Rotate overlay (landscape).
- Install gate page (phones only, not installed).
- Exact menus and screens come from later specs.

## Edge cases

- Landscape orientation: the rotate overlay covers the whole app and must hide again as soon
  as the phone is upright. It shows only on touch phones (coarse pointer, short screen), never
  on desktop browsers, which are always wider than tall.
- Keyboard open: a bottom menu, once one comes back, must not cover input fields.
- Pull down on iOS standalone can reveal a blank area behind the page: background color must
  match the theme.
- Old cached service worker serving a stale app after a deploy.
- The player opens the app from a Safari tab, then installs; sessions may not carry over.

## Acceptance criteria

- [x] AC-1: The manifest is valid and served with the right content type, with the fields
      listed in rule 5.
- [x] AC-2: The page has the viewport, theme color, and Apple touch icon tags, and uses
      `viewport-fit=cover`.
- [x] AC-3: The top bar and the bottom of the content area include safe-area padding.
- [x] AC-4: Every interactive control meets the 44 x 44 point minimum.
- [x] AC-5: The service worker caches the app shell and never caches `/api/*` responses.
- [x] AC-6: With the network down, the app shows the offline screen and a retry button.
- [x] AC-7: ~~Install hint banner.~~ Replaced by the install gate (G-AC-1 to G-AC-11).
- [x] AC-8: In landscape the rotate overlay covers the app, and it disappears in portrait.
- [ ] AC-9: Manual check on a real iPhone 17 Pro Max: installs, opens full screen, nothing
      hidden by the Dynamic Island or home indicator, no accidental zoom.
- [x] AC-10: When a new version is waiting, the app shows a reload prompt, and tapping it
      activates the new version. (Added 2026-12-18 to cover rule 8.)
- [x] AC-11: The page itself cannot scroll or bounce: `html` and `body` are locked to the
      screen, the app fills them, and only the content area scrolls, with overscroll contained.
      (Added 2026-12-18 after the on-device check showed the whole page rubber-banding.)
- [x] AC-17: In the installed app the page behind the game (`html` and `body`) and the manifest
      `background_color` (launch screen) are peach (#c4552f), so the strip iOS leaves under the
      web view is peach instead of cream. Browser tabs and desktops keep cream. (Asked by the
      user 2026-12-18; the fade iOS draws behind the status bar stays: it is iOS's, not ours.)
- [x] AC-12: ~~Replaced by AC-17 (issue 001 solved by colouring the strip; confirmed on the device
      2026-12-18).~~ The app fills the whole screen with no gap: the app shell and the install page are
      pinned to all four screen edges (`position: fixed; inset: 0`) and do not get their height
      from a chain of percentage heights. The bottom menu's bottom edge is the bottom of the
      screen. (Added 2026-12-18: on the device a cream strip about 60 points tall showed under
      the menu while the page was at rest.) **Failed on the device at v0.01** (the strip stayed
      after the app was pinned to the screen edges): see AC-14.
- [x] AC-14: The app shell is never given a height of its own, on any device or mode. It is
      pinned to the web view's edges (`fixed inset-0`), so on an installed iPhone it ends where
      iOS ends the web view (894 points on a 956 point Pro Max) and the bottom menu stays fully
      visible and tappable. (Rewritten 2026-12-18. The first AC-14 sized the shell to the screen
      height on installed phones; on the device that made the shell taller than the web view and
      cut off the Farm button, so it was reverted in v0.03.)
- [x] AC-15: ~~Retired 2026-12-18 by spec 005 (no room in the menu top bar).~~ Temporary diagnostic: next to the version, the top bar prints the window height,
      the screen height, and the bottom safe-area size in points (for example "h874 s956 b34").
      Removed once the gap bug is confirmed fixed on the device.
- [x] AC-16: The app shell has no bottom menu. (Added 2026-12-18: removed by the user while the
      iOS bottom gap is unsolved. With no menu, the strip under the web view is the same cream
      as the content, so it should not show.)
- [x] AC-13: ~~Retired by spec 009.~~ The top bar shows the version (now "v0.14") next to the title "Peachy Acres". It
      does not change the title's accessible name, and it is not a control.

Automated tests cover AC-1 to AC-8 and AC-10 to AC-16 (as far as code can: iOS itself is only checked on the device). AC-9 is a checklist the user runs on the device, because
a real iPhone cannot be driven from here. The user sends screenshots from the phone.

## Decisions (2026-12-18)

1. **Offline:** friendly "can't reach the farm" screen with retry. Nothing playable offline.
2. **Push notifications:** out of scope here. They get their own later spec.
3. **Orientation:** portrait only. iOS is not known to honor the manifest `orientation`
   setting (to be confirmed on the device), so when the phone is turned sideways the app shows
   a full-screen "please rotate your phone" overlay.
4. **Devices:** layout works on all phones, but we only tune and test on the user's
   iPhone 17 Pro Max.
5. **Look and feel:** warm peach and cream, light theme. Dark brown text. The app icon is the
   user's pixel-art peach (chosen 2026-12-18), replacing Claude's first placeholder.
6. **Sound:** out of scope here. Sound effects get their own later spec. (iOS web apps cannot
   vibrate.)
7. **Testing:** Claude cannot open the live site. After each deploy the user checks the
   installed app on the iPhone and sends screenshots of anything that looks wrong.

## Open questions

None. Waiting for the user to approve the spec.

## On-device checklist (AC-9)

Run on the iPhone 17 Pro Max after the deploy. Send screenshots of anything that looks wrong.

1. Open the live site in Safari. The "Peachy Acres plays as an app" page with the iPhone steps should show instead of the game.
2. Share, then Add to Home Screen. Leave "Open as Web App" on.
3. Open the new Peachy Acres icon. There should be no Safari bars.
4. The peach top bar should reach the very top of the screen, behind the clock and the Dynamic
   Island, with the title fully visible below them. The status bar text should be readable.
5. There is no bottom menu for now. The bottom of the screen should be plain cream, with no
   white bar or two-color strip.
6. The game should not zoom on double tap or pinch, and not bounce or refresh when pulled down.
7. Turn the phone sideways: a "Please rotate your phone" screen should cover the game, and
   disappear when upright again.
8. Turn on airplane mode, close the app, and open it again: "Can't reach the farm" with a
   "Try again" button should show. Turn airplane mode off and tap Try again.
9. The install page should not appear inside the installed app, and the game should load.
10. After a later deploy, open the app twice: a "new version is ready" bar with a Reload
    button should show, and Reload should load the new version.

## Implementation notes

- Files: `frontend/src/components/` (AppShell, OfflineScreen, RotatePrompt, InstallHint,
  UpdateBanner), `frontend/src/pwa/`, `frontend/src/sw/` (service worker), `frontend/public/`
  (manifest and icons).
- The icons are built from the user's art, `frontend/art/peach-icon-source.png`, by
  `frontend/scripts/make-icons.py` (crops the rounded square, fills its black corners, writes
  full-bleed squares; the maskable one shrinks the peach to 75% so a round crop keeps it whole).
  To change the icon, replace the source and rerun the script. Keep file names and sizes.
- iOS keeps the old Home Screen icon until the app is deleted and added again.
- The service worker is built as its own entry to `/sw.js` by `vite.config.ts`.

## Change request 2026-12-18: PWA-only gate (Approved 2026-12-18)

> Requested by the user: if the game is not running as an installed app, it should say the game
> must be played as an installed app and show the steps. Approved by the user on 2026-12-18
> ("sounds good, start the work"), including the phone check below.

### Proposed rules

G1. When a phone is not running the game as an installed Home Screen app, the whole screen is a
    "Install to play" page. The game itself, its menus, and its data requests do not run.
G2. "Installed" means the page was launched from the Home Screen icon: `display-mode:
    standalone` matches, or Safari's `navigator.standalone` is true. This is the same check as
    the old install hint (`isStandalone`).
G3. The page explains why in one line ("Peachy Acres plays as an app") and shows numbered steps
    for the player's device. Draft iPhone steps:
    1. Open this page in Safari (if it is open inside another app, use that app's
       "Open in Browser" option).
    2. Tap the Share button.
    3. Tap Add to Home Screen.
    4. Keep "Open as Web App" switched on, then tap Add.
    5. Open Peachy Acres from your Home Screen.
G4. The page follows the same look as the rest of the app (peach and cream, 44 point tap
    targets, safe areas, no bounce), and the rotate-your-phone screen still covers it when the
    phone is sideways.
G5. This page replaces the small install hint banner (rule 9), which is then removed.

### Decisions (answered by the user)

1. **Who is gated:** phones only. Desktop browsers are not gated and can play in the browser.
   (Gate applies to phones and tablets that are not running as an installed app.)
2. **Bypass:** local dev (localhost) only. The live site has no bypass.
3. **Devices with steps:** iPhone and Android. The page picks the steps for the player's phone.
   - Android draft steps: open the page in Chrome, tap the menu (three dots), tap
     "Install app" or "Add to Home screen", confirm, then open Peachy Acres from the Home screen.
4. **Wording:** headline "Peachy Acres plays as an app", then a line saying to add it to the
   Home Screen, then the steps.

### How a phone is detected

A phone is a touch screen (`pointer: coarse`) whose short side is 600 points or less. That is
true upright and sideways, and false for iPads, laptops and desktops. Android steps show unless
the browser says it is an iPhone, iPad or iPod.

### Acceptance criteria

- [x] G-AC-1: In a normal browser tab (not installed), the install page shows instead of the
      game, and no game request is made.
- [x] G-AC-2: When launched from the Home Screen (standalone), the game shows and the install
      page does not.
- [x] G-AC-3: The page lists the install steps for the player's device.
- [x] G-AC-4: The old install hint banner is gone.
- [x] G-AC-5: The rotate screen still covers the install page on a sideways phone.
- [x] G-AC-6: The install page's controls meet the 44 x 44 point minimum.
- [x] G-AC-7: Desktop browsers (non-phones) are not gated.
- [x] G-AC-8: On localhost the gate is skipped; on any other host it applies.
- [x] G-AC-9: iPhone shows the iPhone steps and Android shows the Android steps.
- [x] G-AC-10: The headline reads "Peachy Acres plays as an app".
- [x] G-AC-11: The install page shows the app icon above the headline, with rounded corners like
      a Home Screen icon. It is decoration (empty alt text) and not a control. (Requested by the
      user 2026-12-18.)
