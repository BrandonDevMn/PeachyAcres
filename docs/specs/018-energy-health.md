# 018 Energy and health bars

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18 (energy 100)

> **Changed by 054** (2026-12-19): each character level above 1 adds 10 max energy and 1 max health; the stored maximums include it.

## Goal

Show the player's energy and health in the top bar. They are the first player stats. For now they
only show; spending and refilling them comes with the gameplay specs (farming, fishing, food,
sleep).

## Decided with the user (2026-12-18)

- An energy bar and a health bar in the top bar. Both start at 10. Energy is blue, health is green.
- **Show only for now:** stored on the server at 10/10. Nothing spends or refills them yet.
- **Maximum 10 for now, may grow later** (for example with levels): store the current value and
  the maximum for each.
- **Layout:** a slim row under the menu title, across the top bar: energy on the left, health on
  the right.
- **Icons:** Claude draws 48 x 48 pixel art like the other icons (spec 012): a blue lightning
  bolt for energy, a green heart for health. The user can swap in their own art later.

## Changed 2026-12-18: energy starts at 100

The user asked for starting energy 100. Energy can't be above its maximum (rule 1), so new
characters start at **energy 100 of 100**; health stays 10 of 10. Existing characters are not
changed: they keep energy 10 of 10 (the user's choice). The rules below are updated.

## Rules

1. **Values.** Each player has energy and health, each with a current value and a maximum. New
   characters start at energy 100 of 100 and health 10 of 10. Characters made before this change
   keep what they have (10 of 10). Values are whole numbers, never below 0 or above the
   maximum. The server owns them (architecture rules); the app only shows them.
2. **The row.** On every menu screen (spec 005 top bar), under the menu title, one row:
   - Left half: the energy icon (20 points), a bar, and "100/100".
   - Right half: the health icon, a bar, and "10/10".
   The bar's fill is the share of the maximum (100 of 100 is full). Energy fill is blue, health fill
   is green, on a light see-through track so both read on the peach bar.
3. **Not shown** on sign-in, character or farm setup, or the offline, slow-down and reload
   screens (they have no menu bar).
4. **Read aloud** (VoiceOver): "Energy, 100 of 100" and "Health, 10 of 10".
5. **Nothing changes them yet.** A later spec says what spends and refills them.

## Data

Migration `0006_player_stats.sql` adds four columns to `characters`, each
`INTEGER NOT NULL DEFAULT 10`: `energy`, `energy_max`, `health`, `health_max`. Adding columns with
a default works with the old code and gives existing characters 10/10 (compatibility rule 3).
Since the energy-100 change the server writes the starting values itself; the column defaults
stay 10 (columns are never changed in place), so older characters keep 10 of 10.
Applied live before the code that reads them (rule 4).

## API

No new endpoint. `GET /api/v1/me/character` gets a new response field (allowed within v1):

```json
{ "character": { "userName": "...", "iconId": "...",
  "stats": { "energy": { "current": 100, "max": 100 }, "health": { "current": 10, "max": 10 } } } }
```

Changing name or icon (spec 010) answers with the same shape.

## UI

Top bar on every menu screen: the new row under the title. The bar gets about 24 points taller.

## Edge cases

- The smallest iPhone (375 points wide): both halves fit on one line with "100/100" in full.
- Later, a maximum above 10 (say 25/25) must still fit; the numbers use tabular digits.
- An old copy of the app that doesn't know `stats` ignores it (new field only).
- Text stays readable with the iPhone's larger text sizes up to the default largest (no wrapping
  into the title).

## Acceptance criteria

- [x] AC-1: A new character has energy 100/100 and health 10/10, stored on the server.
- [x] AC-2: Characters made before the change keep energy 10/10 and health 10/10.
- [x] AC-3: `GET /api/v1/me/character` (and the profile save) answers with `stats`, shape pinned
      by a test.
- [x] AC-4: Every menu screen shows the row: energy icon, blue bar, "100/100" left; health icon,
      green bar, "10/10" right.
- [x] AC-5: The bars' fill matches current over maximum (tested with values other than 10/10).
- [x] AC-6: Setup, offline, slow-down and reload screens show no stats row.
- [x] AC-7: VoiceOver reads "Energy, 100 of 100" and "Health, 10 of 10".
- [x] AC-8: Both icons are 48 x 48 palette PNGs listed in `frontend/src/icons.ts` (spec 012).

Tests: `backend/tests/game/stats.test.ts`, `backend/tests/routes/energy-health.test.ts`,
`frontend/tests/energy-health.test.tsx`. Code: `backend/src/game/stats.ts`,
`frontend/src/components/StatsRow.tsx`. Icons drawn by `frontend/scripts/draw-stat-icons.py`
into `frontend/art/pixel/stat-energy.png` and `stat-health.png` (hand-made 48 x 48 art wins in
`make-pixel-icons.py`). Migration 0006 applied live on 2026-12-18 before the code.

## Open questions

None. Approved as written.
