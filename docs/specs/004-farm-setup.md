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
- The four reference farms look like different places (cottage, sci-fi, swamp, desert). If the
  choice ever changes gameplay, it must be decided now or clearly marked as looks-only.

## Acceptance criteria

Written once the open questions are answered.

## Open questions

1. Is the farm icon looks-only, or is it a farm type that will change gameplay later?
2. Name format, and must farm names be unique?
3. Reroll the name, like character names?
4. Only these 4 icons, or more later?
5. Can the farm name and icon change later?
