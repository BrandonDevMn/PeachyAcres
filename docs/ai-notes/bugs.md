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

## Log

