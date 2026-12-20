# 004 Farm setup

**Status:** Built (2026-12-18, v0.08; on-device check pending)
**Last updated:** 2026-12-18

## Goal

Right after creating their character (spec 003), the player sets up their farm: a randomly
generated farm name and a farm icon picked from a preset list.

## Decided with the user (2026-12-18)

- Comes after character creation, before the game.
- The farm gets a randomly generated name.
- The player picks a farm icon. Style reference: `docs/art/reference/004-farm-icons-reference.png`
  (4 pixel-art farms: a cottage with windmill and sunflowers, a futuristic dome farm with solar
  panels and a robot arm, a stilt hut in a swamp with a boat and mushrooms, a desert adobe with
  palms and cacti).
- **The farm icon is looks only.** It never changes gameplay. Gameplay farm types, if ever wanted,
  get their own spec.
- **Farm name format:** one word + a place word, for example "Bramble Farm" or "Juniper Ranch".
  (Word lists to agree.)
- **Farm names are not unique.** Many players can own a "Bramble Farm".
- **Reroll:** a "New name" button, as on the character screen.
- **Changing later:** wanted, built with the first menu (same as the character).
- **Icons:** the 4 farms from the reference sheet. More can be added later.

## Rules

1. **When.** A signed-in farm with a character but no farm setup sees the farm screen instead of
   the game, every time, until it saves. After saving, the game opens.
2. **Name.** The server makes it: one word + a space + one place word, from the lists below
   (60 x 8 = 480 names), for example "Bramble Farm".
   Names are not unique.
3. **Reroll.** "New name" asks the server for another random name, as often as the player likes.
4. **Icon.** The player picks one of the 4 farm icons. None is picked at the start; "Move in" stays
   disabled until one is. Looks only: it never changes gameplay.
5. **Save.** "Move in" sends the name and icon id. The server checks the name is one word from
   the first list, a space, and one place word, and that the icon exists, then saves. The client
   never decides a name is valid.
6. **Once.** Saving a second time answers 409. (Changing comes with the first menu spec.)

### Word lists

First words (60): Apple, Aspen, Birch, Bramble, Briar, Bumble, Buttercup, Cedar, Chestnut, Clover, Copper, Cricket, Daisy, Dandelion, Driftwood, Elder, Fern, Fiddle, Foxglove, Golden, Hazel, Heather, Honey, Ivy, Juniper, Lavender, Linden, Maple, Marigold, Meadowlark, Mulberry, Moonbeam, Moss, Nettle, Oak, Pebble, Pine, Poppy, Primrose, Pumpkin, Quail, Rain, River, Rose, Rowan, Saffron, Sage, Sparrow, Starling, Stone, Sun, Sunflower, Thistle, Thyme, Tumble, Velvet, Willow, Windmill, Wren, Yarrow.

Place words (8): Farm, Ranch, Acres, Homestead, Gardens, Fields, Hollow, Grove.

### Icons

4 icons, cut from the sheet as square PNGs and shown about 150 points wide with their name under
them: `cottage` "Cottage", `tech-dome` "Tech dome", `swamp-hut` "Swamp hut", `desert-oasis` "Desert
oasis".

## Data

New migration: `farm_profiles`, one row per farm: `farm_id` (primary key, points at `farms`),
`name`, `icon_id`, `created_at`. A separate table so `farms` keeps spec 002's columns.

## API (all need a session, spec 002)

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/farm` | none | `{ farm: { name, iconId } }` or `{ farm: null }` | 401 |
| POST | `/api/farm/name` | none | `{ name }` (a random name) | 401 |
| POST | `/api/farm` | `{ name, iconId }` | `{ farm }` | 400 bad name or icon, 409 already set up, 401 |

## UI

- Farm screen (in the app shell): heading "Choose your farm", the name in large text with a "New
  name" button, the 4 farm icons in a 2 x 2 grid with their names under them (the picked one
  outlined), and a "Move in" button at the bottom.
- After saving: the game screen ("The farm is open!").

## Edge cases

- Players with a character but no farm set up (anyone who finished v0.07) go to this screen on
  their next visit.
- Closing the app halfway: they come back to this screen, not the game.
- The four farms look like different places, but the choice is looks only.

## Acceptance criteria

- [x] AC-1: A farm with a character but no setup gets the farm screen, also after reopening the
      app; a set-up farm gets the game. A farm without a character still gets the character
      screen first.
- [x] AC-2: The suggested name is one listed word, a space and one listed place word.
- [x] AC-3: "New name" shows another name.
- [x] AC-4: The 4 icons show with their names; picking one outlines it; "Move in" is disabled
      until then.
- [x] AC-5: Saving stores the name and icon and opens the game.
- [x] AC-6: The server rejects names not built from the lists, unknown icons, a second setup, and
      requests without a session.
- [x] AC-7: Every tap target is at least 44 x 44 points.

Tests: `backend/tests/game/farm.test.ts` (name rules), `backend/tests/routes/farm-setup.test.ts`
(server), `frontend/tests/farm-setup.test.tsx` (screen and flow). Icons:
`frontend/scripts/make-farm-icons.py` cuts `frontend/art/farm-icons-source.png` into
`frontend/public/farms/<id>.png` (432 px, transparent corners). Icon ids and labels live in
`backend/src/shared/farm-icons.ts`.

## Open questions

1. ~~Looks or farm type~~ Answered 2026-12-18: looks only.
2. ~~Name format, unique~~ Answered 2026-12-18: one word + place word; not unique.
3. ~~Reroll~~ Answered 2026-12-18: yes, a New name button.
4. ~~Icons~~ The 4 from the sheet; more can be added later.
5. ~~Change later~~ Answered 2026-12-18: yes, with the first menu.
6. **To confirm at approval:** the word lists, the icon names, and the screen wording.
