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

## Workflow summary

Feature: spec (Draft) -> Claude pushes back with questions -> user approves -> run tests
-> write tests, then code -> rerun with coverage.

Bug: find cause -> update spec if wrong -> write failing test -> watch it fail -> fix -> rerun.

## Quality bar

- Coverage thresholds are enforced in each `vitest.config.ts`: 100% for `backend/src/game/**`,
  90% or higher elsewhere. Never lower them or exclude files. Write the test.
- Test files are named after the spec they cover. Every acceptance criterion has a test.
