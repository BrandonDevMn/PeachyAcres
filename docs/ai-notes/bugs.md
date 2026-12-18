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

