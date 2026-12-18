# 003 Character creation

**Status:** Draft
**Last updated:** 2026-12-18

## Goal

A player who has just made a farm creates their character before playing: a user name that is
unique on the server, and a profile icon picked from a preset list.

## Decided with the user (2026-12-18)

- Sign-in stays as in spec 002 (two buttons: Create my farm, Sign in).
- After "Create my farm", the player is walked through creating a character.
- The character has a server-unique user name and one profile icon from a preset list.
- Icon style reference: `docs/specs/art/003-profile-icons-reference.png` (24 pixel-art portraits:
  robot, farmer, mermaid, knight, witch, wizard, elf archer, vampire, ghost, fairy, bearded
  archer, pirate, princess, viking, gold-helmet soldier, plague doctor, mushroom girl, fox, dryad,
  frog, beekeeper, cactus, hooded rogue, lilac-haired girl).

## Rules

Draft. Nothing below the "Decided" list is a rule until the open questions are answered.

## Data

Proposed: a `characters` table, one row per farm: `farm_id`, `user_name`, `user_name_key`
(lower case, unique), `icon_id`, `created_at`.

## API

To write once the rules are settled.

## UI

To write once the rules are settled.

## Edge cases

- **Conflict with spec 002:** spec 002 says the player types nothing and no personal data is
  stored. A typed user name can be a real name. See open question 1.
- Two players picking the same name at the same moment: the database must reject the second.
- Farms created in v0.06 before this spec have no character yet: they go to character creation
  on their next visit.
- The player closes the app halfway through: the farm exists, the character does not. They come
  back to character creation, not the game.
- **Some reference portraits look very close to well-known characters** (the red-haired mermaid,
  the blonde princess with a crown, the green-capped elf). Using look-alikes of protected
  characters is a legal risk. See open question 4.

## Acceptance criteria

Written once the open questions are answered.

## Open questions

1. Typed user names (could be a real name) or generated ones the player can reroll?
2. Name rules: length, allowed characters, upper/lower case, blocked words.
3. Can the name and the icon be changed later? Do other players ever see them?
4. Icons: use this sheet's art (cut into 24 icons) with the look-alikes replaced, or new art?
5. Order: character right after the passkey is made, or before it?
