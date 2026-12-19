# 042 Monthly blessings

**Status:** Draft
**Last updated:** 2026-12-18

## Goal

Each real-world month gives every player a small bonus, the **Blessing of {Month}**, shown in
the game. October's is a monster-themed twist (more monsters). One month is left empty for a
future animal-related blessing.

## Decided with the user (2026-12-18)

- Names are plain: "Blessing of January", "Blessing of February" and so on. No themed names.
- One effect per month, **no repeats**:

  | Month | Effect | With our dice (see below) |
  | ----- | ------ | ------------------------- |
  | January | +10% energy | Sleeping fills energy to 110 (instead of 100) |
  | February | +10% health | Sleeping fills health to 11 (instead of 10) |
  | March | Fishing finds 10% more often | d100 **41+** catches (was 51+): 60% |
  | April | Foraging finds 10% more often | d100 **41+** finds (was 51+): 60% |
  | May | Mining finds 10% more often | d100 **41+** finds (was 51+): 60% |
  | June | Seasonal fish 10% more likely | On a catch, the pond's own fish 43% (was 5–6 on a d6, 33%) |
  | July | Seasonal jewel 10% more likely | On a find, d10 **9–10** is the jewel: 20% (was 10 only) |
  | August | Seasonal woodland discovery 10% more likely | On a find, d10 **9–10** is the discovery: 20% (was 10 only) |
  | September | 10% fewer monsters | No battles this month (5% − 10 points is below 0) |
  | October | 10% more monsters | d20 **1–3** starts a battle: 15% (was 1 only, 5%) |
  | November | Crops grow 10% faster | Ripe after **9** watered days (was 10) |
  | December | None for now | Kept for a future animal blessing (e.g. cows giving milk) |

- **"10%" means +10 percentage points** (the user's choice), applied to the chance as it is
  today.

## Rules (proposed, to confirm)

1. **The server decides the month** and applies the blessing in its rules (game files stay pure:
   the month is passed in, like "now"). The app only shows it.
2. **Where it shows:** a small "✦ Blessing of March" line under the date in the top bar. Tapping
   it opens a sheet saying what it does this month, in plain words ("Fishing finds something more
   often this month: 60% instead of 50%."). December shows nothing until it has a blessing.
3. **Only the month's own effect changes**; everything else is as in specs 020 to 041.
4. **Energy and health months:** sleeping fills to the bonus amount; the bars show it (for
   example 110/100). When the month ends, nothing is taken away; the next sleep fills to the
   usual maximum.
5. **June's seasonal fish:** a d6 can't give 43%, so in June the catch's second roll is a d100:
   58 or more is the pond's own fish.
6. **Crops in November:** a crop planted in October and still growing ripens at 9 watered days
   once November starts; one planted in November that's still growing on December 1 needs 10.

## Data

None expected: the month comes from the clock.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/blessing` | none | 200 `{ "blessing": { "month": 3, "name": "Blessing of March", "text": "..." } \| null }` | |

Existing answers keep their shapes; the dice inside them follow the month.

## Open questions

1. **Whose clock decides the month:** the server's (UTC, the same for everyone; a player in the
   US sees the new month in the evening of the last day) or the player's own time zone?
2. **Energy and health months:** does the bar's maximum become 110 (110/110), or is it a bonus
   above it (110/100)?
3. **September:** with +10 points, monsters drop from 5% to 0%, so there are no battles at all
   that month. Is that what you want, or a smaller cut (e.g. a d20 of 1 only on a second roll)?
4. **The morning screen:** should it also announce the blessing on the first day of a new real
   month?
5. Confirm the order: September fewer monsters, November faster crops, December empty.
