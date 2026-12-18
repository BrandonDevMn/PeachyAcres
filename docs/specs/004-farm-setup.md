# 004 Farm setup

**Status:** Draft
**Last updated:** 2026-12-18

## Goal

Right after creating their character (spec 003), the player sets up their farm: a randomly
generated farm name and a farm icon picked from a preset list.

## Decided with the user (2026-12-18)

- Comes after character creation, before the game.
- The farm gets a randomly generated name.
- The player picks a farm icon. Style reference: `docs/specs/art/004-farm-icons-reference.png`
  (4 pixel-art farms: a cottage with windmill and sunflowers, a futuristic dome farm with solar
  panels and a robot arm, a stilt hut in a swamp with a boat and mushrooms, a desert adobe with
  palms and cacti).
- **The farm icon is looks only.** It never changes gameplay. Gameplay farm types, if ever wanted,
  get their own spec.
- **Farm name format:** one word + a place word, for example "Bramble Farm" or "Juniper Ranch".
  (Word lists to agree.)
- **Farm names are not unique.** Many players can own a "Bramble Farm".
- **Reroll:** a "New name" button, as on the character screen.

## Rules

Draft. Nothing below the "Decided" list is a rule until the open questions are answered.

## Data

Proposed: new columns on `farms` (`name`, `name_key`, `icon_id`) through a new migration, or a
separate `farm_profiles` table. To decide while building.

## API

To write once the rules are settled.

## UI

To write once the rules are settled.

## Edge cases

- Players with a character but no farm set up (anyone who finished v0.07) go to this screen on
  their next visit.
- Closing the app halfway: they come back to this screen, not the game.
- The four farms look like different places, but the choice is looks only.

## Acceptance criteria

Written once the open questions are answered.

## Open questions

1. ~~Looks or farm type~~ Answered 2026-12-18: looks only.
2. ~~Name format, unique~~ Answered 2026-12-18: one word + place word; not unique.
3. ~~Reroll~~ Answered 2026-12-18: yes, a New name button.
4. Only these 4 icons, or more later?
5. Can the farm name and icon change later?
