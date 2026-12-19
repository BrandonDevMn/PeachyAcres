# 053 Skills

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

> **Changed by 056** (2026-12-19): sending a dog on an adventure gives 1 Ranching XP; Ranching raises the dogs' find chance.

## Goal

Every player has a skill for each activity. Doing the activity earns XP, XP raises the skill's
level, and each level makes that activity a little more likely to succeed. Designed with the
user on 2026-12-19 (questions answered one at a time).

## Rules

1. **Six skills:** Fishing, Mining, Foraging, Farming, Ranching (cows and chickens) and Combat.
2. **Start:** every player, new and existing, starts each skill at level 1 with 0 XP. Past
   actions don't count.
3. **XP:** 1 XP per try, whether or not it works:
   - Fishing: each cast. Mining: each swing. Foraging: each forage.
   - Farming: each crop watered (Water all gives 1 XP per crop it waters). Planting and
     harvesting give none.
   - Ranching: each animal milked or collected from (Milk all gives 1 XP per animal).
   - Combat: each Attack and each Run.
   - A try the server refuses (too tired, no tool, out of season) gives nothing.
   - A gather that starts a battle (spec 039's d20) still gives its gather XP: the try and its
     energy count. (Claude's call while building; the user can change it.)
4. **Levels:** going from level L to L + 1 takes L × 10 XP (level 2 at 10 XP, level 3 at 30 XP in
   total, level 10 at 450). There is **no top level**.
5. **Chance:** a skill's success chance is **49% + 1% per level**, so level 1 is 50%, the same
   as today. It can't go above 100% (level 51 and up never miss).
   - **Fishing, Mining, Foraging:** the d100 that finds something.
   - **Ranching:** the d100 that gives milk or an egg from a fed animal. An unfed animal still
     never does.
   - **Combat:** Run gets away on a **d100** (replacing today's d20 of 11+).
   - **Farming:** a new **abundant harvest** roll. Harvesting a ripe slot rolls a d100; on a
     success a d3 decides the crops: 1 or 2 gives 1 crop (as usual), 3 gives 2 crops. On a miss
     the harvest gives 1 crop as usual.
6. **Blessings add up** (spec 042): a blessed month adds its 10% on top of the skill. In March,
   Fishing at level 3 is 49 + 3 + 10 = 62%. Other blessings (seasonal finds, monsters, energy)
   are unchanged.
7. **Unchanged:** what a find is (the seasonal d10 and the June roll), battle starts (d20 of
   1–4), Attack damage, energy costs, and prices.

## Data

- New table `skills`: `farm_id`, `skill` (`fishing`, `mining`, `foraging`, `farming`,
  `ranching`, `combat`), `xp` (total, integer, default 0), primary key (`farm_id`, `skill`). A
  missing row means level 1 with 0 XP. Migration 0017, add-only.
- The level is worked out from the total XP (pure function in `backend/src/game/skills.ts`).

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me/skills` | | 200 `{ "skills": [{ "skill", "level", "xp", "xpToNext", "chance" }] }` | 401 |

- Every action that gives XP adds an optional response field `skill`:
  `{ "skill", "level", "xp", "xpToNext", "chance", "leveledUp" }` (additive, spec 011).
- Run's answer keeps its fields; its roll is now a d100.

## UI

- **You page:** a Skills section with a row per skill: the skill's icon, "Mining · Level 3",
  an XP bar ("12/30 XP") and the chance ("51%").
- **Action screens** (pond, tunnel, woodland): a small line under the button, "Mining Lv 3 ·
  51%".
- **Level up:** a toast, "Mining level 2!".

## Edge cases

- Two taps at once: XP is added in the same D1 batch as the action, so each try counts once.
- Account deletion removes the skill rows.
- Old app pages ignore the new `skill` field.
- Art: each skill needs an icon (48 × 48). Until art arrives, the rows reuse the existing place
  and item icons.

## Acceptance criteria

- [x] AC-1: A new player has six skills at level 1, 0 XP, 50%.
- [x] AC-2: Each try gives 1 XP to its skill (hit or miss); refused tries give none; Water all
      and Milk all give 1 XP per crop or animal.
- [x] AC-3: Levels follow L × 10 XP with no cap; the chance is 49 + level, at most 100.
- [x] AC-4: Fishing, Mining, Foraging and Ranching use the skill chance; Run uses a d100.
- [x] AC-5: An abundant harvest rolls the d3: 1–2 gives 1 crop, 3 gives 2.
- [x] AC-6: Blessings add their 10% on top.
- [x] AC-7: The You page lists the skills; action screens show level and chance; a level-up
      shows a toast.

## Notes from building

- The user approved the spec on 2026-12-19 ("do it").
- Server: `game/skills.ts` (levels from total XP, `successFrom`), every chance roll takes the
  level (`findFrom(gather, month, level)` adds the blessing), `routes/skills.ts` adds 1 XP inside
  each action's batch with the same condition as the action. Migration `0017_skills.sql`.
- App: `apiFetch` fires `SKILL_EVENT` for any POST answer with a `skill`; App keeps the skills,
  shows the level-up toast and keeps it up for 2.5 s over the find's toast.
- Tests: `backend/tests/game/skills.test.ts`, `backend/tests/routes/skills.test.ts`,
  `frontend/tests/skills.test.tsx`.
- Older specs that changed have a "Changed by 053" note: 020, 021, 025, 029, 037, 039, 042, 048, 050.

- The user's skill icons arrived the same day (`skill-*.png`, magenta removed, imported with
  `make-pixel-icons.py`).

## Open questions

None.
