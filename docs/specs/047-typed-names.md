# 047 Typed names

**Status:** Draft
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

## Rules (proposed, to confirm)

1. **Where:** character setup, farm setup, and changing them later on Profile.
2. **Errors as you type:** "3 to 20 characters", "Letters, numbers, spaces, - and ' only",
   "That name is taken", "Please pick a different name". The server checks the same rules.
3. **Letters** include accented letters (é, ñ, ü) so names in other languages work.
4. **Existing names stay** as they are; they already fit the rules.
5. **Data:** a lower-case key for farm names with a unique index (characters already have one).
6. **Privacy (spec 024 and the user's rule):** a typed name is game text, not personal data; the
   setup screens say "Don't use your real name".

## Open questions

1. Approve the proposed rules above.
