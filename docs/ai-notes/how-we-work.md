# How we work

The full rules are in [CLAUDE.md](../../CLAUDE.md). This file records preferences and
agreements that came up in conversation.

## Preferences

- **Specs are written together.** Claude does not draft game rules or numbers on its own and
  treat them as decided. The user and Claude write each spec in conversation. (2026-12-18:
  the first placeholder farming spec was deleted for this reason.)
- **No unapproved game logic in the repo.** Code follows an approved spec, never the other way.
- **Claude's own memory feature is not used.** This folder is the memory.
- **Ask before deleting code** the user did not mention. Report it and offer options.
- **Commit and push to `main` after every change the user asks for**, without waiting to be
  told. (2026-12-18: the user corrected an assumption that pushing needed a separate request.)
  Keep commits small and tied to one request.

- **Ask questions one at a time**, using the multiple-choice question tool where possible.
- **The user tests on a real iPhone** and sends screenshots or screen recordings. Claude cannot
  open the live site (the sandbox blocks `workers.dev`). Ask for a screenshot after every
  change to layout or behavior that only iOS can confirm, and say exactly what to look for.
- **Do not explain away something odd in a screenshot.** Compare it with a frame at rest and
  say what you do not know. (The bottom strip was first called a bounce frame and was wrong.)
- **Ship a measurement with a guess** when the behavior is device-only. The version number and
  the height readout in the top bar exist for this.
- **Do not make code changes when the user only asks a question** ("do you see any issues?",
  "suggest a fix"). Answer, propose, and wait for "do it".
- **The user may stop mid-task.** Leave the repo in a known state and write what is
  unfinished in `docs/issues/` and `docs/ai-notes/handoff.md`. "hold on" means stop now and wait.
- **Text between tool calls may not reach the user.** Put anything they must read (a prompt, a
  question) in the final reply or a message tool, not between calls.
- **Townspeople are the user's.** For a new character, give a copy-paste prompt (name in the
  "First McSomething" style, bio, one-line town description, greetings, situational lines, art
  request); the user brings back a zip with a CHARACTER.md. Use their words verbatim; where they
  gave no line, say something factual instead of inventing one in their voice.
- **Numbers the user leaves to Claude** ("you pick for now") are written in the spec as Claude's
  pick, so they can be revisited.
- **One commit per spec or bug**, each pushed (and build-checked) on its own.

## Workflow summary

Feature: spec (Draft) -> Claude pushes back with questions -> user approves -> run tests
-> write tests, then code -> rerun with coverage.

Bug: find cause -> update spec if wrong -> write failing test -> watch it fail -> fix -> rerun.

## Quality bar

- Coverage thresholds are enforced in each `vitest.config.ts`: 100% for `backend/src/game/**`,
  90% or higher elsewhere. Never lower them or exclude files. Write the test.
- Test files are named after the spec they cover. Every acceptance criterion has a test.

## Images (user's rule, 2026-12-18; how to import: codebase-map.md "Art pipeline")

- **Never draw or generate images.** No new pixel art from scripts, no generated pictures. When a
  feature needs art, list exactly what is needed (ids, sizes, what each shows) and ask the user;
  they get it made and send it back. Import it with `frontend/scripts/import-art-sheet.py` or
  `import-scene-panels.py` (add a sheet to `art_sheets.py` and regenerate the templates with
  `make-art-sheets.py`). Until art arrives, show what exists (item icons, plain tiles).
- The old drawing scripts (`draw-*.py`) are history: don't run them to make new art.

