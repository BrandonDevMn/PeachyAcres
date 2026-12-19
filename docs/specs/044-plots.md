# 044 Plots

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

## Goal

Players can own more than one field. The field moves into a **Plots** menu on the farm, and more
plots can be bought for Gold.

## Decided with the user (2026-12-19)

- The menu is called **Plots**. The Farm page becomes: your farm banner, then three rows:
  **Plots** (with a short status like "4 ripe"), **Sleep**, **Mailbox**.
- **Plot 1 comes with the house** (free). Existing players' current field becomes Plot 1, crops
  and all. New players start with Plot 1 empty.
- **Prices:** Plot 2 costs 250 Gold, then each plot doubles: 500, 1,000, 2,000, 4,000, 8,000 ...
  **No limit** on how many.
- **Buy in the Plots menu:** a "Buy Plot 2 · 250 Gold" row under your plots, with a confirm first
  ("Buy Plot 2 for 250 Gold?").
- **Every plot has 10 slots** and works like today's field (spec 029): planting, watering,
  ripening, withering, harvest.
- **Water all works one plot at a time** (each plot's page has its own).
- **Each plot's row shows a short status:** "Plot 2 · 3 ripe, 5 need water", or "Plot 2 · Empty".
- **The Crossroads "Today" panel adds up all plots** ("7 ripe across your plots"); tapping it
  opens Plots.
- **Art:** no new pictures. Plots and each plot use the soil picture; Buy uses the sprout.

## Rules (approved 2026-12-19)

1. **Price of plot N** (N 2 or more): 250 × 2^(N − 2) Gold. Plot 1 is free.
2. **Buying** takes the Gold and adds the plot in one step; without enough Gold the row is greyed
   out and says "You need 250 Gold". Two taps at once never buy two or charge twice.
3. **A plot's page** is titled "Plot 2" and goes back to Plots; it is today's field screen.
4. **Plot status words:** ripe and need-water counts, in that order; "Growing" if there are crops
   but none ripe or thirsty; "Empty" if none.
5. **Data:** a new `plots` count per character (1 for everyone to start). Slots are numbered across
   plots (Plot 2's slots are 11 to 20). Plot 1 stays in `field_slots` exactly as it is (its CHECK
   only allows 1 to 10, so old pages keep working); plots 2 and up live in a new `plot_slots`
   table with the same columns (found while building; approved rule unchanged).
6. **API (additive):** a list of plots with their status, a plot's field, buying a plot; planting,
   watering and harvesting take an optional `plot` (1 if missing).

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me/plots` | | 200 `{ plots: [{ plot, ripe, thirsty, growing, empty }], nextPrice }` | 404 no character |
| POST | `/api/v1/me/plots` | `{ plot }` (the next one) | 201 the same + `items` | 400, 404, 409 `already_have`, `not_enough_gold` |
| GET | `/api/v1/me/field?plot=2` | | 200 `{ slots, plot }` | 400 bad plot, 404 not owned |
| POST | `/api/v1/me/field/plantings`, `/waterings`, `/harvests` | optional `plot` | as before, plus `plot` | 400, 404 as above |

Migration 0011 (applied live 2026-12-19 before the code): `characters.plots`, `characters.plots_mark`
(the purchase batch's mark), and `plot_slots`.

## Acceptance criteria

- [x] AC-1: Everyone has Plot 1; existing fields are Plot 1 with their crops.
- [x] AC-2: Plot N costs 250 × 2^(N − 2) Gold, no limit; buying takes the Gold and adds the plot
  together; too little Gold is 409 and greys the row; a repeated tap buys one and charges once.
- [x] AC-3: Planting, watering (one plot at a time) and harvesting work in any owned plot and
  leave the others alone; an unowned plot is 404; withering works in every plot.
- [x] AC-4: Farm: banner, then Plots (all plots' status), Sleep, Mailbox. Plots: each plot with
  its status, then "Buy Plot N" with a confirm. A plot's page is "Plot N", back to Plots.
- [x] AC-5: The Crossroads tile, Today lines and the sleep warnings add up every plot; Today
  lines open Plots.

Tests: `backend/tests/game/plots.test.ts`, `backend/tests/routes/plots.test.ts`,
`frontend/tests/plots.test.tsx`.
