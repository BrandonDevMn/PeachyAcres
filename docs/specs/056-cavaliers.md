# 056 Cavaliers

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

## Goal

Cavalier King Charles Spaniels ("Cavaliers") as farm dogs. Walter builds dog beds, Daisy sells
Cavaliers, and once a day each dog can go on an adventure and may bring something back. Designed
with the user one question at a time (2026-12-19); they said to start once the zip arrived. The
names, lines and art are the user's (DOGS.md), verbatim.

## Rules

1. **Dog beds:** Walter McHammer builds them, one Cavalier per bed. Bed 1 costs **50 Oak Wood and
   50 Gold**; each next bed doubles both (100 + 100, 200 + 200 …), no limit. A confirm first.
2. **Cavaliers:** Daisy McMoo sells them for **200 Gold** each, into the first empty bed. Two coats
   (the user's art): **Blenheim** and **Black and tan**; the player picks which to buy. Without an
   empty bed Daisy says no.
3. **Names:** a new Cavalier gets a random name from the user's 30; rename any time (spec 047's
   rules); names can repeat.
4. **Adventures:** each dog once per game day. Sending one costs **5 energy** and the result comes
   back **at once**. A d100 at the **Ranching** chance (49% + level, spec 053; 50% at level 1)
   finds something; then a d3 picks **1 Oak Wood, 1 Stone or 1 Trout**. Each dog sent gives **1
   Ranching XP** (and counts towards the character level, spec 054).
   - **Send all** sends every dog that hasn't gone today, as far as the energy goes.
   - Without 5 energy, or for a dog that already went today, it's refused and nothing is taken.
5. **The farm:** a **Dogs** row on the farm appears with the first bed. The Dogs page lists each
   bed: the dog asleep in it (or the empty bed), its name, and "Go on an adventure" or "Back from
   today's adventure"; Send all at the top; tap a dog's name to rename it.

## The user's words

- **Names:** Biscuit, Duchess, Waffles, Pippin, Maple, Clover, Teddy, Poppy, Mabel, Toffee, Buttons,
  Rosie, Noodle, Honey, Pip, Mochi, Tilly, Muffin, Archie, Bonnie, Peaches, Crumpet, Dottie, Pickle,
  Sunny, Truffle, Maisie, Cocoa, Fudge, Sprout.
- **Daisy:** shop "Cavaliers are cuddly little shadows with ears like silk!"; bought "Oh, {name}
  already knows you’re their favorite—happy birthday, little one!"; no bed "Every bed is spoken for,
  sugar—ask Walter to make another!"
- **Walter:** shop "Round, snug, and tea-break tested—every pup deserves a proper bed."; built
  "There we are! I call this one the Snuggle-Nest—mind the fresh sawdust."
- **Found:** "{name} trots home proudly with {item}!" · "A muddy nose, a wagging tail, and
  {item}—well found, {name}!" · "{name} drops {item} at your feet and beams."
- **Empty:** "{name} found no treasure, but brought back plenty of tail wags." · "No luck today—{name}
  still had a lovely sniff around." · "{name} returns empty-pawed and ready for a cuddle."
- **Tired:** "You need 5 energy to set off on a dog adventure." · **Already went:** "{name} has
  already had today’s adventure."

## Data

Migration 0020, add-only: `characters.dog_beds` (default 0) and `dog_beds_mark`; table `dogs`
(`id`, `farm_id`, `bed`, `name`, `coat`, `adventure_day`, `adventure_mark`, `created_at`), one dog
per bed (unique `farm_id`, `bed`).

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me/dogs` | | 200 `{ beds: [{ bed, dog }], nextCost }` | |
| POST | `/api/v1/me/dogs/beds` | `{ bed }` | 201 `{ …, items }` | 409 `already_have`, `not_enough` |
| POST | `/api/v1/me/dogs` | `{ coat }` | 201 `{ …, items, dog }` | 409 `no_bed`, `not_enough_gold` |
| POST | `/api/v1/me/dogs/names` | `{ dogId, name }` | 200 `{ … }` | 400 `invalid_name`, 404 |
| POST | `/api/v1/me/dogs/adventures` | `{ dogId }` or `{ all: true }` | 200 `{ …, stats, items, adventures: [{ dogId, found }], skill, characterLevel }` | 409 `too_tired`, `already_went` |

A dog: `{ id, name, coat: "blenheim" | "black-tan", wentToday }`. `nextCost`: `{ "oak-wood", gold }`.

## UI

- **Walter:** a third section, "Build Dog bed N", with its cost and his words.
- **Daisy:** a Cavaliers section with her line, the two coats to pick, and Buy (200 Gold).
- **Farm:** a Dogs row (after the first bed) → the Dogs page.
- **Toasts:** a find shows "+1 Oak Wood" etc.

## Edge cases

- Two taps at once: building, buying and sending each happen once (marks, as for barns).
- Deleting a character removes the dogs.
- Old pages ignore the new fields; nothing existing changes.

## Acceptance criteria

- [x] AC-1: Walter builds dog beds at 50 Oak Wood + 50 Gold, doubling; a confirm first.
- [x] AC-2: Daisy sells a Blenheim or Black and tan for 200 Gold into the first empty bed, with a
      random name from the list; no bed, no dog.
- [x] AC-3: An adventure costs 5 energy, once per dog per day, finds on the Ranching chance, then
      Oak Wood, Stone or Trout on a d3; 1 Ranching XP per dog; Send all as far as energy goes.
- [x] AC-4: The farm's Dogs row and page; renaming; the user's lines with names and items filled in.

## Notes from building

- The user's zip had two coats (Blenheim, Black and tan) with their own sleeping-bed and Dogs-menu
  pictures. Claude's calls: Daisy lets you pick the coat (Blenheim if an old page names none); the
  farm's Dogs row shows the first dog's coat; Send all shows one line per dog and one toast.
- Server: `game/dogs.ts`, `routes/dogs.ts`; migration `0020_dogs.sql`.
- App: `DogScreens.tsx` (Daisy's Cavaliers, the Dogs page), `dogs.ts` (the user's words); Walter's
  screen builds any list of items (a bed takes no Stone).
- Tests: `backend/tests/game/dogs.test.ts`, `backend/tests/routes/dogs.test.ts`,
  `frontend/tests/cavaliers.test.tsx`.

## Open questions

None.
