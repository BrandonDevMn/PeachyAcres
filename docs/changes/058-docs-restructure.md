# 058 Docs restructure

**Status:** Approved (2026-12-20). In progress.
**Touches:** all of `docs/`, `CLAUDE.md`, `backend/src/shared/balance.ts` (new), test names.

## Goal

The old specs were a change log (57 files, about 295 KB) used as the source of truth: to learn
how fishing works now, a session had to read about 20 of them and work out which rules later ones
replaced. This change rewrites them into reference docs that describe the game as it is now, so a
session reads CLAUDE.md, the handoff and `docs/INDEX.md`, then only the two or three docs its task
needs. No game rule changes: only where and how rules are written.

## Decisions (the user's, 2026-12-20)

- Reference docs in three folders: `design/` (one per game system), `ux/` (design system and
  screens), `tech/` (backend, frontend, deploy, code map).
- Every number moves into one data file, `backend/src/shared/balance.ts`; docs refer to it.
- Changes are proposed in `docs/changes/`, one file per feature; the reference docs are updated
  and the change file deleted in the same commit as the code.
- No decisions log: the why sits next to its rule; postponed ideas go in "Ideas / not now".
- Rules have stable IDs; tests cite them; `npm run docs:check` lists rules without tests.
- Old specs are deleted once fully moved (git keeps them). `ai-notes/` is dissolved: gotchas go
  to the tech doc they belong to, bug history is dropped (tests and git keep it).
- Session start reads CLAUDE.md, `docs/handoff.md` and `docs/INDEX.md` only.
- One system per commit, pushed when tests pass; the user reviews afterwards.
- Where old specs contradict each other or the code, ask the user (one question at a time).

## How to move one system

1. Read the old specs in its row below, the relevant entries of `ai-notes/decisions.md`,
   `bugs.md` and `issues-and-solutions.md`, any `ux-handoff/` part, and the code (the code is
   what's live; where it disagrees with a spec, ask).
2. Write the design doc (and its UX screen doc) from the templates: current rules only, with IDs,
   `*Why:*` lines for decisions still in force, `(device)` tags.
3. Move the system's numbers into `balance.ts` (code reads them from there; tests stay green).
4. Rename the system's test `describe`/`it` names to cite the new rule IDs instead of old
   `AC-N`s, and point code comments at the new doc instead of `docs/specs/NNN`.
5. Add the docs to `docs/INDEX.md`, tick the rows below, delete each old spec whose every target
   is ticked, delete moved entries from the ai-notes files.
6. Run the full suite with coverage and typecheck, commit ("Change 058: <system>"), push, check
   the build, update the handoff.

## Checklist

Order: tech first, then the UX foundation (so screen docs can name components), then the game
systems, each with its screens.

| # | Target doc (prefix) | From old specs | Done |
| - | ------------------- | -------------- | ---- |
| 1 | `tech/deploy.md` (DEPLOY), `tech/codebase-map.md`, `ux/art.md` (ART, pipeline) | deployment.md, handoff, codebase-map | ✅ step 1 |
| 2 | `tech/backend.md` (BE) | 011, 024, 013 (server), 002 (passkeys, sessions) | ✅ 024 deleted (002 in row 6) |
| 3 | `tech/frontend.md` (FE) | 001 (PWA, gate, layout lock, service worker), 009 (build stamp), 011/013 (reload and slow-down screens) | ✅ 001, 011, 013 and `issues-and-solutions.md` deleted |
| 4 | `ux/design-system.md` (DS) | 031, 014, 012 (style), 028, 034 (accessibility), 035, 015 | ✅ 012, 014, 015, 028 deleted (031 in row 5, 034 in row 9, 035 in row 13) |
| 5 | `ux/app-shell.md` (SHELL) | 052, 005, 006, 017, 001 (safe areas) | ✅ 005, 006, 017, 031 deleted; 052 waits for rows 10, 14 |
| 6 | `design/account.md` (ACCOUNT) + `ux/onboarding.md` (ONBOARD) | 002, 009 (delete), 010, 016, 034 (welcome) | ✅ 002, 009, 010, 016 deleted |
| 7 | `design/player.md` (PLAYER) | 003, 004, 047, 049, 018, 054 | ✅ all deleted; `balance.ts` started |
| 8 | `design/items.md` (ITEM) + `ux/bag-and-you.md` (BAG) | 008, 033 (Bag, You) | ✅ 008 deleted; 033 waits for row 14 (shops) |
| 9 | `design/time.md` (TIME) + `ux/sleep.md` (SLEEPUI) | 019, 022, 036, 042, 034 (night) | ✅ all deleted, 034 too |
| 10 | `design/gathering.md` (GATHER) + `ux/action-screens.md` (ACT) | 020, 021, 025, 037, 027, 041 (tools), 032, 028 | ✅ 020, 021, 025, 037 deleted (032, 035 in row 13); 027, 041 wait for row 14; 052 for row 14 |
| 11 | `design/skills.md` (SKILL) | 053 | ✅ deleted |
| 12 | `design/combat.md` (COMBAT) + `ux/battle.md` (BATTLEUI) | 039, 041 (sword) | ✅ 039 deleted; 041 waits for row 14 (Marnie's starter) |
| 13 | `design/farming.md` (FARM) + `ux/farm.md` (FARMUI) | 029, 044, 032, 035 | ✅ all deleted |
| 14 | `design/town.md` (TOWN) + `ux/town-screens.md` (TOWNUI) | 007, 046, 023, 026, 030, 038, 040, 033 (shops), 027, 041, 052 | ✅ all deleted |
| 15 | `design/community.md` (COMM) | 043, 042 (News Board) | ✅ deleted (News Board went to TIME) |
| 16 | `design/animals.md` (ANIMAL), `design/dogs.md` (DOG) | 045, 048, 050, 056 | ✅ all deleted |
| 17 | `design/casino.md` (CASINO) | 055 | ✅ deleted |
| 18 | `design/admin.md` (ADMIN) | 051, 057 | |
| 19 | Finish: dissolve `ai-notes/`, fold and delete `ux-handoff/`, make `docs:check` fail on rules without tests, delete `docs/specs/` and this file | | |

A row's split may change while writing (a doc over 300 lines splits); update the row when it does.

## Where it stopped

Rows 1 to 17 are done. Next: row 18 (`design/admin.md`).
