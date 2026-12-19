# 042 Monthly blessings

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

> **Changed by 053** (2026-12-19): the gather blessings add their 10% on top of the skill chance (March Fishing at level 3: 62%).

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
  | September | 10% fewer monsters | d20 **1–2** starts a battle: 10% (new usual is 20%, below) |
  | October | 10% more monsters | d20 **1–6** starts a battle: 30% |
  | November | Crops grow 10% faster | A seed planted in November starts with 1 watered day (so 9 more) |
  | December | None for now | Kept for a future animal blessing (e.g. cows giving milk) |

- **"10%" means +10 percentage points** (the user's choice), applied to the chance as it is
  today.

- **The month is the server's, in UTC** (the same moment for everyone).
- **Monsters change every month (changes spec 039):** the usual chance goes from 5% to **20%**
  (a d20 of **1–4** starts a battle). September makes it 10%, October 30%.
- **January and February raise the maximum:** energy is 110/110 in January, health 11/11 in
  February. When the month ends, anything above the usual maximum is **cut** to it (110 → 100,
  11 → 10).
- **November:** a seed planted in November starts at 1 watered day instead of 0 and keeps that
  head start even if it ripens in December. Crops planted in other months aren't changed.
- **Where it shows:** a **News Board inside Town**, listed with the shops. Its top post is
  always this month's blessing; more posts may come later. Nothing in the top bar, and no
  morning-screen announcement. The board has its own art (the user supplies it).

## Rules (approved 2026-12-19)

1. **The server decides the month** and applies the blessing in its rules (game files stay pure:
   the month is passed in, like "now"). The app only shows it.
2. **The board's post** names the blessing and says what it does in plain words ("Fishing finds
   something more often this month: 60% instead of 50%."). In December it says there is no
   blessing this month.
3. **Only the month's own effect changes**; everything else is as in specs 020 to 041.
4. **June's seasonal fish:** a d6 can't give 43%, so in June the catch's second roll is a d100:
   58 or more is the pond's own fish.
5. **The cut at month's end** happens the next time the server reads the character after the
   month changes (no timers).

## Data

None expected: the month comes from the clock.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/blessing` | none | 200 `{ "blessing": { "month": 3, "name": "Blessing of March", "text": "..." } \| null }` | |

Existing answers keep their shapes; the dice inside them follow the month.

## Acceptance criteria

- [x] AC-1: `GET /api/v1/blessing` names each month's blessing ("Blessing of March") with its text;
  December answers `blessing: null`; no session needed; the month is UTC.
- [x] AC-2: January sleep fills energy to 110 of 110 (an old 10-energy character to 11); February
  health to 11 of 11; the next call in a later month cuts them back.
- [x] AC-3: March fishing, April foraging, May mining find on a d100 of 41 or more (40 misses);
  other months stay at 51.
- [x] AC-4: June: a catch's second roll is a d100, 58+ the pond's fish, `d6` null.
- [x] AC-5: July: a d10 of 9 is the jewel; August: a d10 of 9 is the discovery.
- [x] AC-6: Battles start on a d20 of 1-4; 1-2 in September; 1-6 in October.
- [x] AC-7: A seed planted in November starts with 1 watered day, and keeps it.
- [x] AC-8: The News Board is the last row in Peachyville; its top post is the blessing (December
  says there is none); nothing in the top bar.

Tests: `backend/tests/game/blessings.test.ts`, `backend/tests/routes/monthly-blessings.test.ts`,
`frontend/tests/monthly-blessings.test.tsx`.

## Notes from building

- The month is worked out once per `/me` call (`blessingMonth` in `routes/blessing.ts`), which
  also cuts energy and health above this month's maximum (one UPDATE that only changes a row
  that is over). Game files get the month as a parameter.
- The test clock (`NOW` in the test helpers) moved from January 2027 to 11 December 2026, so
  ordinary tests see a month without a blessing.
- Art: the user's `place-news-board` became `menu-news-board`, and `icon-blessing` (magenta keyed)
  became `game-blessing`. 123 icons.

## Art request (delivered 2026-12-19)

Same style and rules as `docs/art/brief.md`: pixel art for 48 x 48, at most 32 colours, dark
brown outline.

| Name | What it shows |
| ---- | ------------- |
| place-news-board | A wooden town notice board on two posts with a little shingled roof, a few pinned papers; one paper at the top has a small gold star. Fills its square like the other place icons. |
| icon-blessing | A small gold four-pointed sparkle, on magenta, for the blessing post. |
