# 054 Character level

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

## Goal

Skills (spec 053) add up to a character level. Every 10 skill levels the character levels up and
gets more room for energy and health. Designed with the user on 2026-12-19 (questions answered one
at a time).

## Rules

1. **Counting:** the character level comes from the **sum of all six skill levels**. A new
   character's sum is 6 (six skills at level 1), so it is **character level 1**.
2. **Levels:** character level = ⌊sum ÷ 10⌋ + 1. Level 2 at a sum of 10, level 3 at 20, level 4
   at 30, and so on, with no top level.
   - Example: Mining 3, Fishing 3, everything else 1 → sum 10 → level 2.
3. **Reward:** each character level above 1 adds **+10 max energy** and **+1 max health**.
   Level 3: 120 energy, 12 health (from 100 and 10).
4. **Only the maximum goes up:** a level-up doesn't refill anything (54/100 becomes 54/110). Sleep
   fills to the new maximum as usual (spec 022).
5. **Blessings work on the new maximum** (spec 042): January's "a tenth more energy" at level 3
   is 120 + 12 = 132; February's health likewise.
6. **One action, one check:** the action that takes the sum across a multiple of 10 levels the
   character up at once. A skill level-up can never skip a character level (skills go up one
   level at a time).

## Data

- `characters.level` (integer, default 1), migration 0018, add-only. The maximums stay in
  `energy_max` and `health_max`: a level-up adds 10 and 1 to them in the same write that
  raises `level`, only if `level` is still the old value (two actions at once level up once).
- Existing players: on their next action the game works out their level from their skills (all
  at level 1 or a little higher today) and applies any level they're owed.

## API

- `GET /api/v1/me/character` adds `level` and `levelProgress: { sum, next }` (the skill-level sum
  and the sum the next level needs). Additive (spec 011).
- Every action answer with a `skill` (spec 053) adds an optional `characterLevel:
  { level, leveledUp }`.
- `GET /api/v1/admin/players` adds each player's `level`.

## UI

- **You page card:** "Level 3" under your name, and "7 more skill levels to level 4".
- **Footer:** a small "Lv 3" next to energy and health.
- **Level-up toast:** "You reached level 3! +10 energy, +1 health". It wins over a skill's
  level-up toast that comes with it.
- **Admin panel:** each player's row shows their level.

## Edge cases

- Characters made before spec 018's change can have a stored maximum of 10 energy; the +10 per
  level is added to whatever is stored.
- Deleting a character removes the level with the character row.
- Old app pages ignore the new fields.

## Acceptance criteria

- [x] AC-1: A new character is level 1; the level is ⌊sum of skill levels ÷ 10⌋ + 1.
- [x] AC-2: Levelling up adds 10 max energy and 1 max health per level; current values don't
      change; sleep fills to the new maximum.
- [x] AC-3: Blessings add a tenth of the new maximum.
- [x] AC-4: Two actions at once level up once.
- [x] AC-5: The You page card, the footer and the Admin list show the level; a level-up shows
      its toast.

## Notes from building

- The user approved the spec on 2026-12-19 and confirmed a level-up happens by itself (no
  button to press).
- Server: `game/skills.ts` (`characterLevelOf`, `levelSum`, `levelProgress`),
  `routes/skills.ts` `applyCharacterLevel` runs after every action that gives XP; the answer then
  carries `characterLevel`, and after a level-up its `stats` show the new maximums. Migration
  `0018_character_level.sql`. Character answers (GET, POST, PATCH) carry `level` and
  `levelProgress`.
- App: `apiFetch` fires `CHARACTER_LEVEL_EVENT`; App shows the toast over the skill's, then
  re-reads the character.
- Tests: `backend/tests/game/character-level.test.ts`, `backend/tests/routes/character-level.test.ts`,
  `frontend/tests/character-level.test.tsx`.

## Open questions

None.
