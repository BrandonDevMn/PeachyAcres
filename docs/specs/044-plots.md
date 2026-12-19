# 044 Plots

**Status:** Draft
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

## Rules (proposed, to confirm)

1. **Price of plot N** (N 2 or more): 250 × 2^(N − 2) Gold. Plot 1 is free.
2. **Buying** takes the Gold and adds the plot in one step; without enough Gold the row is greyed
   out and says "You need 250 Gold". Two taps at once never buy two or charge twice.
3. **A plot's page** is titled "Plot 2" and goes back to Plots; it is today's field screen.
4. **Plot status words:** ripe and need-water counts, in that order; "Growing" if there are crops
   but none ripe or thirsty; "Empty" if none.
5. **Data:** a new `plots` count per farm (1 for everyone to start). Slots are numbered across
   plots (Plot 2's slots are 11 to 20), so today's field rows stay exactly as they are and old
   pages keep working on Plot 1.
6. **API (additive):** a list of plots with their status, a plot's field, buying a plot; planting,
   watering and harvesting take an optional `plot` (1 if missing).

## Open questions

1. Approve the proposed rules above.
