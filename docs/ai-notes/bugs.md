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

## Log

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
- **Status:** fixed in code; waiting for the user's screenshot. If a gap remains, next step is
  JavaScript that sets the app height from the real screen height.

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

