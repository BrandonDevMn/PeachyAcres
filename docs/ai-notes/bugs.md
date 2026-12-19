# Bugs

Game bugs we have hit, newest first. Every entry follows the test-driven bug workflow in
[CLAUDE.md](../../CLAUDE.md): cause, spec change, failing test, fix.

## Entry template

```
## YYYY-MM-DD: Short title

- **Symptom:** what the player or developer saw.
- **Cause:** the actual root cause.
- **Spec:** which spec changed, or "no change needed".
- **Test:** the file and test name that failed first.
- **Fix:** what changed.
- **Lesson:** anything that would prevent this class of bug.
```

## 2026-12-19: Pages popped in after opening (spec 052)

- **Symptom:** the user's recording of the new UI: the farm page grew Barns and Coops rows a moment
  after opening (and Plots changed from "Your fields" to "Growing"); action screens showed
  "Tool: …" and a grey button, then filled in; the Bag showed empty tiles first; the ☰ menu's
  icons appeared after its names; every title faded in grey.
- **Cause:** each page read its own data only when it opened (barns, coops, plots, the Bag); the
  menu was created on open, so its pictures were decoded then; the title had a 0.25 s fade.
- **Spec:** 052 rule 10 and AC-9 added.
- **Test:** `frontend/tests/ui-rewrite.test.tsx` "No pop-in" (five tests, all failed first).
- **Fix:** the Crossroads also reads barns, coops and plot counts; App keeps the last Bag and
  passes it to the action screens and the Bag (they refresh after); the menu stays mounted with
  `aria-hidden` + `inert` and slides with a CSS transition; no title fade.
- **Lesson:** a page should open with what the game already knows and refresh quietly; read
  on the Crossroads what the next pages need.

## 2026-12-19: Selling exactly half a stack lost the other half

- **Symptom:** found while building spec 043: selling 2 of 4 Trout to Gill left no Trout at all
  (any shop; any sale of exactly half a stack).
- **Cause:** the sale's batch subtracted first ("quantity > N") and then deleted the row if it
  held exactly N ("the last ones"). Subtracting N from 2N leaves exactly N, which the delete then
  removed.
- **Spec:** no change needed (spec 023 already says only the sold items go).
- **Test:** `backend/tests/routes/gill.test.ts` "sell exactly half: the other half stays".
- **Fix:** `routes/merchant.ts` deletes the "exactly N" row before subtracting. Seeds and buying
  with Gold already did it in that order.

## Log

## 2026-12-18: Bottom strip solved by a workaround (issue 001)

- **Outcome:** after several fixes failed (pinning, screen-height sizing), the user removed the bottom
  menu (v0.04) and later asked for the strip to be peach. `html`/`body` peach under
  `display-mode: standalone` plus a peach manifest `background_color` did it; confirmed on the device.
- **Lesson:** when the platform owns the problem (iOS sizing the installed web view), design around it
  instead of fighting it, and ask the user early which outcome they care about.

## 2026-12-18: Cream strip under the bottom menu in the installed app

- **Symptom:** in the Home Screen app at rest, the white menu stopped about 60 points above
  the bottom of the screen with a cream strip under it. It first showed in the user's first
  screenshots, and Claude wrongly called it a mid-bounce frame. It was still there after the
  bounce fix, so it was a separate bug.
- **Cause (probable, not proven):** the shell got its height from a chain of percentage heights
  (`html`, `body`, `#root`, shell). iOS can report a short page height in installed mode, and
  every link in the chain inherited it.
- **Spec:** AC-12 added to `docs/specs/001-mobile-pwa.md`.
- **Test:** `frontend/tests/mobile-pwa/layout-lock.test.tsx`. Failed 3 ways before the fix.
- **Fix:** the shell and the install page are `fixed inset-0` (still a centered 440 point
  column); the `#root` height rule was removed.
- **Lesson:** do not explain away something odd in a screenshot as a transient state without
  checking it against a frame at rest. Confirm on the device.
- **Status: STILL OPEN. See [docs/issues/001-ios-bottom-gap.md](../issues/001-ios-bottom-gap.md).** First fix (v0.01) did NOT work on the device: the strip stayed, and the version
  stamp proved the phone had the new build. So iOS gives the page a layout area about 60
  points shorter than the screen in installed mode, and even a fixed element is that short.
- **Second try (v0.02, AC-14 and AC-15):** on an installed phone the shell's height is
  `max(window.innerHeight, screen.height)`, and the top bar temporarily prints
  `h<window> s<screen> b<safe bottom>` so a screenshot shows what iOS reports. Waiting for the
  user's screenshot. Remove the readout (AC-15) once the gap is confirmed fixed.
- **v0.02 result:** readout `h894 s956 b34`. The web view really is 894 tall, and the taller
  shell cut off the Farm button. **v0.03** reverts AC-14 (tests changed first and failed, then
  the inline height was removed). The strip is still open.
- **Lesson:** two fixes in a row were guesses about iOS. For device-only behavior, ship a
  measurement with the fix.

## 2026-12-18: Whole page rubber-bands in the installed app

- **Symptom:** in the Home Screen app, dragging made the entire game (top bar, content, and
  menu) slide down about 100 points or up about 150 points and snap back, with cream showing
  where the page had been. Found from a screen recording on the user's iPhone 17 Pro Max.
- **Cause:** only `overscroll-behavior: none` was set on the body, and the shell sized itself
  with `h-dvh`. iOS still rubber-bands the document itself, and `dvh` can differ from the real
  screen height in the installed app.
- **Spec:** rule 4 of `docs/specs/001-mobile-pwa.md` clarified (the page never scrolls or
  bounces, only the content area does) and AC-11 added.
- **Test:** `frontend/tests/mobile-pwa/layout-lock.test.tsx`. It failed 3 ways before the fix
  (html not `overflow: hidden`, body not `position: fixed`, shell using `h-dvh`).
- **Fix:** `html` is `overflow: hidden`; `body` is `position: fixed; inset: 0; overflow: hidden;
  overscroll-behavior: none`; `AppShell` uses `h-full`; only `<main>` scrolls, with
  `overscroll-contain`.
- **Lesson:** a CSS or unit test can only show the lock is in the code. iOS behavior must be
  confirmed on the device, so a new screen recording is the real check. If it still bounces,
  the next step is a `touchmove` handler that blocks drags that start outside the scrolling
  content area.
- **Status:** fixed in code; waiting for the user to confirm on the device.

