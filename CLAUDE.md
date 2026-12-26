# Peachy Acres: working agreement

A menu-based farming RPG, played as an installed PWA on the user's
iPhone. One Cloudflare Worker serves a Hono API (D1 via Drizzle) and a React + Vite + Tailwind
frontend. These rules are not optional.

## Start of every session (read only these)

1. This file.
2. [`docs/handoff.md`](docs/handoff.md): what's next and what's waiting on the user.
3. [`docs/INDEX.md`](docs/INDEX.md): one line per doc. Then open **only** the docs the task needs.
4. List `docs/changes/`: every file there is work in flight (Draft or Approved).

Then tell the user in one or two sentences where things stand. Don't read the other docs, old
code, or every test up front: open them when the task touches them.

## Where things are written

| What | Where |
| ---- | ----- |
| How the game works now: rules, items, townspeople, their lines | `docs/design/<system>.md` |
| How it looks and feels: components, screens, flows | `docs/ux/*.md` |
| How it's built: architecture, API rules, gotchas, deploying | `docs/tech/*.md` |
| Every game number (prices, odds, XP, costs) | `backend/src/shared/balance.ts`, nowhere else |
| A proposed or in-progress change | `docs/changes/NNN-name.md` |
| Open problems spanning sessions | `docs/issues/` |
| What's next | `docs/handoff.md` |

- **The reference docs (`design/`, `ux/`, `tech/`) describe the game as it is now.** They are the
  source of truth. Never write history in them ("used to", "this was changed"): git has history.
- **Every rule has a stable ID** (`FISH-3`), written `- **FISH-3** …`. IDs are never reused or
  renumbered; a removed rule's ID is retired. Each doc names its prefix at the top.
- **The why sits next to the rule**: an indented `*Why:* …` line, only where a future session
  might otherwise "fix" it. Ideas we decided against or postponed go in the doc's last section,
  "Ideas / not now".
- **Game numbers live only in `balance.ts`.** Docs refer to them by name (`balance.gathering.energyPerGo`),
  so they can't drift. Technical limits (rate limits, session length) stay as named constants in
  their code file, and the tech doc names them. Townspeople's lines live in the code files the doc names, verbatim.
- **Rules no test can check** are tagged: `(device)` for what only the phone shows (listed in the
  handoff until checked), `(manual)` for things done by hand, like release steps.
- **Each doc stays under 300 lines.** Split it when it grows (a test fails otherwise).
- **`docs/INDEX.md` lists every reference doc** (a test fails otherwise).
- Templates: `docs/templates/`.

## Working with the user (Brandon)

- **Questions one at a time**, with the multiple-choice question tool where possible. Push back,
  point out conflicts and edge cases. "hold on" means stop now and wait.
- **Game rules are the user's.** Never invent a rule or number and treat it as decided. Numbers
  the user leaves to Claude ("you pick for now") are marked in `balance.ts` as Claude's pick.
- **Townspeople are the user's.** For a new character, give one copy-paste prompt (a punny full
  name like "Gill Netter", a shop name with its little text, bio, one-line town description, greetings, situational lines, art
  request). Use their words verbatim; where they gave no line, say something factual instead.
- **Never draw or generate images.** Write an art request as one copy-paste block; the user
  sends a zip. Pipeline: [`docs/ux/art.md`](docs/ux/art.md).
- **Don't change code when the user only asks a question.** Answer, propose, wait for "do it".
- **Ask before deleting code** the user didn't mention.
- **The user tests on a real iPhone**; the sandbox can't open the live site. After a change only
  the phone can confirm, ask for a screenshot and say exactly what to look for. Don't explain away
  something odd in a screenshot: say what you don't know.
- **Text between tool calls may not reach the user.** Put questions and anything they must read
  in the final reply or a message tool.
- **Commit and push to `main` after every approved change**, without being asked. A push is a
  release: read [`docs/tech/deploy.md`](docs/tech/deploy.md) first. The deploy applies new
  migrations before the code, so a migration ships in the same commit as its code and must work
  with the code already live. Don't apply migrations by hand except in an emergency (DEPLOY-7).
  One commit per change or bug.
- **No personal data**: no PII, passwords or card numbers. Passkeys only. IPs are only
  rate-limit keys, never stored (one exception, the user's: phones connecting in a room, BE-18).
- Don't use Claude's memory feature. Anything worth remembering goes in the docs above.

## Change workflow (features and rule changes)

1. Write `docs/changes/NNN-name.md` from the template (next number after the highest used, in
   `docs/changes/` or git history). Status **Draft**. One file per feature, game and UI together.
   Write new or changed rules exactly as they will read in the reference doc, with their IDs.
2. Push back and ask questions until the user approves. Status **Approved**. No code before this.
3. Run the full suite to confirm we start green.
4. Write the tests (citing rule IDs), then the code.
5. In the **same commit**: update the reference docs and the library page that explains it (LIB-3), put new numbers in `balance.ts`, delete the
   change file. `main` never has code and docs that disagree.
6. Rerun the full suite with coverage, push, check the build, report.

If work stops halfway, the change file stays with a "Where it stopped" section.

## Bug workflow (test first)

1. Find the cause. If a rule was unclear or wrong, fix the reference doc (a changed *rule* needs
   the user's yes).
2. Write a test that reproduces the bug; watch it fail.
3. Fix it. Rerun everything. A lesson worth keeping goes next to the rule or in the tech doc's
   gotchas, not in a log.

## Architecture rules

- All game rules live on the server. The browser displays state and sends actions. Never trust
  the client for prices, timers, drops or XP. (Three exceptions, the
  user's: Hay There's bales, HAY-7, Solitaire's wins, SOLI-19, and what was earned in a mini game, MINI-5. Dice and the live games in rooms, ROOM-2, give nothing, so they stay on the phone.)
- Pure game logic goes in `backend/src/game/` as functions with no I/O. Routes call into it.
- No ticking. Store timestamps or day counts and compute state when asked. "Now" is always a
  parameter so tests control time.
- Shared request/response types and `balance.ts` live in `backend/src/shared/`, imported by both.
- API rules, isolation and compatibility: [`docs/tech/backend.md`](docs/tech/backend.md). In short:
  everything under `/api/v1`, the player is the session cookie's farm and nothing else, errors are
  `{ "error": { "code", "message" } }`, within v1 only add (never remove, rename or retype), and
  database changes are additive first, removals in a later release.

## Tests and coverage

- Tests cite the rule IDs they check, in the `describe`/`it` name (`"FISH-3: a roll of 51+ …"`).
  Every rule not tagged `(device)` or `(manual)` has at least one test (a test fails otherwise;
  `npm run docs:check` lists gaps).
- Coverage must stay above 80% (thresholds in `backend/vitest.config.ts` and
  `frontend/vite.config.ts`; the user's choice, 2026-12-21). Don't exclude files to pass it.

## Commands

```bash
npm install
npm run dev              # API on :8787, web on :5173
npm test                 # all tests
npm run test:coverage    # all tests with coverage thresholds (what the deploy runs)
npm run typecheck
npm run docs:check       # index, doc sizes, rules without tests
```

## Conventions

- TypeScript strict mode. No `any` without a comment explaining why.
- Schema changes go in a new migration in `backend/migrations/`. Never edit an applied one.
