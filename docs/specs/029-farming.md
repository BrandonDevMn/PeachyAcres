# 029 Farming

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

> **Changed by 053** (2026-12-19): watering gives 1 Farming XP per crop; a harvest rolls for an abundant harvest (49% + the Farming level; then a d3: 3 gives 2 crops).

## Goal

The player's farm gets a field. Seeds bought in town (spec 030) are planted, watered every day,
and after 10 watered days harvested. Each crop grows only in its own season.

## Decided with the user (2026-12-18)

- Each crop grows only in a specific season:

  | Season | Crop | Description (the user's) |
  | ------ | ---- | ------------------------ |
  | Sprong | Strawberries | Sweet, juicy berries that thrive in the spring rain. |
  | Soomer | Peaches | Golden, sun-ripened peaches. The signature crop of Peachy Acres. |
  | Fumble | Pumpkins | Big, plump orange pumpkins perfect for harvest season. |
  | Winturr | None | The ground freezes, and farmland becomes dormant. |

- This first batch of crops takes **10 days** to ripen.
- Players start with **1 plot of 10 slots**.
- Seeds come from a new seller in town (spec 030), **10 Gold** each; **1 crop per slot**; crops
  sell for **40 Gold**.
- **Water daily:** a crop ripens after **10 days on which it was watered**. Watering costs **1
  energy per slot**; tap a slot or "Water all".
- **Watering needs a Watering can.** Nobody starts with one; Petunia McSprout (spec 030) gives a free
  starter to anyone without one (like spec 027's poles and pickaxes).
- **When its season ends, an unripe crop withers** and its slot is cleared. Ripe crops can still
  be harvested.

## Rules

1. **The field.** One plot of 10 slots, on the farm page (spec 017) under the Sleep row: "Your
   field", a 5 x 2 grid. Each slot shows one of:
   - **Empty:** soil. Tap to plant (rule 2).
   - **Growing:** a sprout (a seedling, then a bigger plant after 5 watered days), "3/10", and a
     water drop if it hasn't been watered today (a tick if it has). Tap to water (rule 3).
   - **Ripe:** the grown crop. Tap to harvest (rule 4).
2. **Planting.** Only this season's crop can be planted, and it takes one of its seeds from the
   backpack. Planting costs no energy. If the player has no seed: "You need Strawberry seeds.
   Petunia sells them in Peachyville." In Winturr: "The ground is frozen. Nothing grows in
   Winturr."
3. **Watering.** Needs a Watering can in the backpack (else "You need a watering can. Petunia
   has one for you in Peachyville."). 1 energy per slot, once per slot per day, only growing
   (not ripe) crops. "Water
   all" waters every growing slot not yet watered today, in slot order, as many as the player's
   energy allows. Under 1 energy: "Too tired to water."
4. **Growing and ripening.** Each day a crop is watered counts once. A crop is ripe the morning
   after its 10th watered day, that is, once the day has moved on (by sleeping, spec 022). A day
   without water doesn't count, but the crop doesn't die.
5. **Harvesting.** A ripe slot gives 1 crop (Strawberry, Peach or Pumpkin) into the backpack and
   becomes empty. No energy.
6. **Seasons.** On the first day of a new month, every unripe crop of another season has
   withered: its slot is empty. (Worked out when the field is read, no timers.) Ripe crops stay
   until harvested. A crop planted after day 21 of its month can't get 10 watered days in time:
   the plant screen warns "Only {n} days left this season." but allows it.
7. **The server owns it all:** what is planted, the days, the watering, the energy.

## Art (the user supplies it; Claude doesn't draw or generate images)

48 x 48 icons: `item-watering-can`, `item-strawberry-seeds`, `item-peach-seeds`,
`item-pumpkin-seeds`, `item-strawberry`, `item-peach`, `item-pumpkin`; field slot pictures
`field-soil`, `field-sprout`, `field-strawberry-plant`, `field-peach-plant`, `field-pumpkin-plant`
(growing, after 5 days), `field-strawberry-ripe`, `field-peach-ripe`, `field-pumpkin-ripe`;
`menu-field`. Until they arrive the field shows the item icons where they exist and plain
coloured tiles otherwise.

## Data

Migration `0008_field.sql`: table `field_slots (farm_id, slot 1-10, crop, planted_day,
watered_days, last_watered_day)`, primary key (farm_id, slot). An empty slot has no row.

New items: `watering-can`, `strawberry-seeds`, `peach-seeds`, `pumpkin-seeds`, `strawberry`,
`peach`, `pumpkin`.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me/field` | none | 200 `{ "slots": [{ "slot", "crop", "wateredDays", "wateredToday", "ripe" }] }` (10 slots) | 401 |
| POST | `/api/v1/me/field/plantings` | `{ "slot": 3 }` | 200 `{ "slots", "items" }` | 400, 409 `slot_taken` / `no_seed` / `out_of_season` |
| POST | `/api/v1/me/field/waterings` | `{ "slot": 3 }` or `{}` (all) | 200 `{ "slots", "stats", "watered": n }` | 409 `no_watering_can` / `already_watered` / `too_tired` |
| POST | `/api/v1/me/field/harvests` | `{ "slot": 3 }` | 200 `{ "slots", "items", "harvested" }` | 409 `not_ripe` |

All have player-isolation cases (spec 024).

## Acceptance criteria

- [x] AC-1: Pure logic: which crop grows in which month; ripe after 10 watered days and a new
      day; withering at season change; Water all stops at the energy left.
- [x] AC-2: Planting takes a seed and only this season's crop; Winturr and no seed are refused.
- [x] AC-3: Watering needs a Watering can and costs 1 energy per slot, once a day; Water all; too
      tired.
- [x] AC-4: Harvesting a ripe slot adds the crop and empties the slot; unripe is refused.
- [x] AC-5: Unripe crops of a past season are gone when the field is read; ripe ones stay.
- [x] AC-6: The farm page shows the 10-slot field with empty, growing (n/10, drop or tick) and
      ripe slots, and the messages.
- [x] AC-7: Saving is atomic: two waterings at once never take energy twice or count a day twice.
- [x] AC-8: Shapes pinned; isolation cases; the new pictures listed (the user supplies them; see
      Art).

Tests: `backend/tests/game/farming.test.ts`, `backend/tests/routes/farming.test.ts`,
`frontend/tests/farming.test.tsx`, plus isolation cases. Code: `backend/src/shared/crops.ts`,
`backend/src/game/farming.ts`, `backend/src/routes/field.ts` (each action one D1 batch; "marks"
tie later statements to this request's rows), `frontend/src/components/FieldScreen.tsx`.
Migration 0008 applied live before the code. Art: the user's sheet `6-farming`.

## Open questions

None. Approved as written.
