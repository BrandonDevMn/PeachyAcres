# 014 UX polish: instant images and iOS-style motion

**Status:** Built (2026-12-18; AC-9 on-device recording pending)
**Last updated:** 2026-12-18

## Goal

Make the game feel like an iPhone app: pictures are there the moment a screen appears, nothing
flashes between screens, and screens slide in and out the way iOS screens do. The user has done no
frontend or UX work and asked Claude to lead this (2026-12-18).

## What the screen recording showed (2026-12-18, iPhone, build 91e2351)

Frames: `docs/art/reference/014-video-popin-frames.png` (10 frames a second at three moments).

1. **Pictures pop in late.** The character grid shows empty boxes, then the pictures arrive in
   bunches over about 0.4 seconds. The inventory tiles show empty boxes before the gold coin and
   fishing pole appear. Cause: each picture is downloaded only when its screen opens, and the
   offline helper (service worker) asks the network every time instead of keeping them.
2. **Loading text flashes.** "Checking the farm gate..." fills the screen for a moment between
   character creation, farm setup and the Crossroads. "Opening your backpack..." flashes when the
   inventory opens, and "..." shows where the new name goes.
3. **Screens jump.** Every screen change is instant, with no movement, so it reads as a web page.
4. **Pop-ups appear at once** in the middle of the screen; iOS sheets slide up from the bottom.

## Rules

1. **Pictures ready before they are needed.**
   - When the game starts, it loads all icons in the background (33 files, about 45 KB in all).
   - The service worker keeps icons and other pictures once loaded and serves them from the phone
     afterwards (cache first). Each new build caches them under a new name, so changed art still
     arrives.
   - Every picture keeps a fixed size and a soft peach placeholder, so nothing jumps while it loads.
2. **No loading flashes between steps.**
   - After "Start farming", "Move in" or "Sign in", the button shows it is working and the current
     screen stays until the next one is ready; the full-screen "Checking the farm gate..." only
     appears on a cold start.
   - The inventory loads when your page opens, so the backpack opens already filled. If it is not
     ready, the grid shows soft placeholder tiles, not text.
   - The name area keeps its height and shows a soft placeholder bar instead of "...".
3. **iOS-style screen motion.**
   - Going deeper (a row with ›) slides the new screen in from the right while the old one moves a
     little to the left; going back (the ‹ row) does the reverse. About 0.35 seconds, iOS easing.
   - The top bar title cross-fades; the bar itself stays put.
   - Steps in setup (sign-in, character, farm, Crossroads) fade and slide in gently.
4. **Pop-ups as iOS sheets.** The menu-info and delete pop-ups slide up from the bottom with the
   backdrop fading in, and slide down when closed.
5. **Tap feedback.** Rows and buttons dim and shrink very slightly while pressed, like iOS.
6. **Reduce Motion.** If the iPhone's Reduce Motion setting is on, slides become quick fades.
7. **Launch and loading screen** (added by the user 2026-12-18, from a second screen recording that
   showed a black screen, then a plain "Checking the farm gate..." page, then pictures arriving):
   - iOS shows a **launch picture** instead of black while the app opens: peach (#c4552f) with the
     app icon in the middle. One picture per iPhone screen size (`apple-touch-startup-image`).
   - While the game checks the sign-in on a cold start, the **loading screen** looks the same: full
     screen peach, the app icon, "Peachy Acres", a small spinner and "Checking the farm gate...". No
     top bar.
   - It stays until the first screen is ready **and** the icons have loaded, at most 1.5 seconds
     longer, so the first screen appears complete.
8. **Not in this spec:** swipe-from-the-edge to go back (a later spec if wanted), sounds,
   vibration (not available to web apps on iOS).

## Acceptance criteria

- [x] AC-1: On start the game requests every icon once; the service worker serves icons from its
      cache after that, and a new build uses a new cache name.
- [x] AC-2: Pictures have a fixed size and a placeholder background.
- [x] AC-3: Saving the character or farm, or signing in, keeps the current screen (button busy)
      until the next screen is ready; no "Checking the farm gate..." in between.
- [x] AC-4: Opening the inventory from your page shows the items without a loading text; if not
      ready, placeholder tiles.
- [x] AC-5: Going deeper slides in from the right; going back slides the other way; the top bar
      title cross-fades.
- [x] AC-6: Pop-ups slide up from the bottom and down when closed; the backdrop fades.
- [x] AC-7: Pressed rows and buttons show feedback.
- [x] AC-8: With Reduce Motion on, there are no slides, only short fades.
- [x] AC-10: The page links a launch picture for each iPhone screen size; each file exists at that
      size, peach with the app icon.
- [x] AC-11: A cold start shows the full-screen loading screen (icon, title, spinner, status text,
      no top bar), and it waits for the icons for at most 1.5 seconds.
- [ ] AC-9: Checked on the user's iPhone with a new screen recording.

Tests: `frontend/tests/ux-polish.test.tsx`. Pieces: `frontend/src/pwa/preload.ts`, the icon cache
in `frontend/src/sw/logic.ts` (name set per build in `vite.config.ts`), `Sheet.tsx`,
`LoadingScreen.tsx`, motion styles at the end of `frontend/src/index.css`, launch pictures from
`frontend/scripts/make-launch-images.py` linked in `frontend/index.html`.

## Open questions

1. ~~Slide length, edge swipe~~ Approved 2026-12-18 as written; edge-swipe-back later, in its own spec.
