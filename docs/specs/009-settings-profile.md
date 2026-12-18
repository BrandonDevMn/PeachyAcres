# 009 Settings and profile

**Status:** Draft
**Last updated:** 2026-12-18

## Goal

Under Inventory on your page, a Settings row (gears icon) opens a Settings menu with "Delete my
character". A Profile row (ID badge icon) opens a Profile menu where the player changes their user
name and character icon.

## Decided with the user (2026-12-18)

- Settings row below Inventory, icon `docs/specs/art/009-settings-gears-reference.png`.
- Settings contains "Delete my character".
- Profile row opens a Profile menu, icon `docs/specs/art/009-profile-badge-reference.png`, where
  the player can change their user name and character icon (spec 003 said this would come later).

## Rules

Draft. Waiting on the open questions.

## Edge cases

- Deleting cannot be undone, so it needs a clear confirm step.
- We cannot delete the passkey from the player's phone; only the player can, in the Passwords app.
- A new name follows spec 003's rules (generated, unique, reroll); the old name becomes free.

## Acceptance criteria

Written once the open questions are answered.

## Open questions

1. Where the Profile row lives: on your page, or inside Settings.
2. What "Delete my character" deletes, and what the player sees after.
3. Wording, pop-up texts.
