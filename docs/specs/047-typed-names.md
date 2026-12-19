# 047 Typed names

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

## Goal

Players can type their own character name and farm name, not only take a random one.

## Decided with the user (2026-12-19)

- **3 to 20 characters**: letters, numbers, spaces, `-` and `'`. No emoji. Spaces at the ends are
  trimmed and runs of spaces become one.
- **Character names and farm names are both unique**, ignoring capitals. (Live check
  2026-12-19: the 3 existing farm names are all different, so a unique rule fits them.)
- **The dice button stays:** type your own, or tap the dice to fill the box with a suggestion.
- **A short built-in list of slurs and swears is refused:** "Please pick a different name."

## Rules (approved 2026-12-19)

1. **Where:** character setup, farm setup, and changing them later on Profile.
2. **Errors as you type:** "3 to 20 characters", "Letters, numbers, spaces, - and ' only",
   "That name is taken", "Please pick a different name". The server checks the same rules.
3. **Letters** include accented letters (é, ñ, ü) so names in other languages work.
4. **Existing names stay** as they are; they already fit the rules.
5. **Data:** a lower-case key for farm names with a unique index (characters already have one).
6. **Privacy (spec 024 and the user's rule):** a typed name is game text, not personal data; the
   setup screens say "Don't use your real name".

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| POST | `/api/v1/me/character`, PATCH too | `{ userName, iconId }` (any name that fits) | as before, the name cleaned | 400 `invalid_name` with the problem's words; 409 `name_taken` "That name is taken" |
| POST | `/api/v1/me/farm` | `{ name, iconId }` | as before | 400 `invalid_name`; 409 `name_taken` (new) |
| PATCH | `/api/v1/me/farm` (new) | `{ name }` | 200 `{ farm }` | 400, 404 before setup, 409 `name_taken` |

Migration 0012 (applied live 2026-12-19 before the code): `farm_profiles.name_key` filled for the
3 existing farms and a unique index on it. Farm name suggestions skip names that are taken.

## Acceptance criteria

- [x] AC-1: Character and farm names can be any 3 to 20 letters (any language), numbers, spaces,
  - and '; cleaned before saving; the rude-word list is refused.
- [x] AC-2: Both are unique ignoring capitals and spacing; your own name counts as free.
- [x] AC-3: Setup and Profile have a text box and a dice; the problem shows as you type; the
  server's refusal shows until the name changes; "Don't use your real name." under the box.
- [x] AC-4: Profile can rename the farm. (Moved to the Farm page by spec 049.)

Tests: `backend/tests/game/typed-names.test.ts`, `backend/tests/routes/typed-names.test.ts`,
`frontend/tests/typed-names.test.tsx`; older name tests updated to the new rules.

## Notes from building

- A name must hold at least one letter or number ("- ' -" is refused as "Letters, numbers ...").
- The rude-word check looks inside the name with spaces and punctuation removed, so a few real
  words are caught too (for example "Scunthorpe"). Words that hide inside common ones ("ass",
  "dick", "cock") are left off the list for that reason.
- A taken name no longer swaps in a new suggestion by itself (spec 003 AC-7, spec 010 AC-4):
  your typed name stays and says "That name is taken"; the dice gives another.
