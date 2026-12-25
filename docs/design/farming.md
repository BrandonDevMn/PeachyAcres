# Farming

Rule prefix: `FARM` · Numbers: `balance.farming` (seed prices: TOWN) · Code:
`backend/src/game/farming.ts`, `routes/field.ts`, `shared/crops.ts` · Screens:
[ux/farm.md](../ux/farm.md)

Fields on the farm, in plots of 10 slots. Plant a seed of the season, water it every day, and once it has
sprouted it may give a fruit each day until the season ends.

## Crops

- **FARM-1** Each season has its own crop (`shared/crops.ts`): Strawberries in Spring, Peaches in Summer,
  Pumpkins in Fall. Thistles are Spring's too, and Coffee Beans Fall's. Each comes from its own seeds. Nothing grows in Winter.

## Plots

- **FARM-2** Everyone has Plot 1, free. Plot N (2 or more) costs `balance.farming.secondPlotPrice` ×
  2^(N − 2) Peachies, with no limit; plots are bought in order. Buying takes the Peachies and adds the plot
  in one write: two taps at once buy one and charge once (the request names the plot it buys).
  Too few Peachies is 409 `not_enough_gold`.
- **FARM-3** (manual) Plot 1's slots are stored in `field_slots` (slots 1 to 10); plots 2 and up in
  `plot_slots`, numbered across plots (Plot 2's slot 1 is 11).
  *Why:* `field_slots` has `CHECK (slot BETWEEN 1 AND 10)`, which SQLite can't change without
  rebuilding the table (BE-9).
- **FARM-4** Planting and watering act on one owned plot (Plot 1 when none is named);
  another player's or an unowned plot is 404. Each plot reports how many slots need water
  today, are planted, and are empty (`ripe` is always 0, for older pages).

## Planting, watering, fruit

- **FARM-5** Planting puts the crop the player chose (`crop`; the season's own when the request names none, for
  older pages) in an empty slot and takes one of its seeds from the Bag. It needs a Watering can, its energy (FARM-11) and one of its uses (SKILL-11). Something that
  isn't a crop is 400. Refusals, in order: it can't be planted this season (`out_of_season`), too late (FARM-12), slot taken
  (`slot_taken`), no seed (`no_seed`), no Watering can (`no_watering_can`), too little energy (`too_tired`).
- **FARM-6** Watering needs a Watering can, any tier (`no_watering_can`), and its energy per slot
  (FARM-11; `too_tired`), once per slot per day, plants only (`already_watered`).
  Watering one whole plot takes every planted slot not yet watered today, in slot order, as far
  as energy goes (every plot at once: FARM-10). Each crop watered earns Farming XP (SKILL-2).
- **FARM-7** Each day a plant is watered counts once (a seed planted in November starts with one, TIME-8). It has sprouted after
  `balance.farming.daysToSprout` of them. A day without water doesn't count, and nothing dies of thirst. Each field action is one write;
  statements that follow an earlier one check the random mark it wrote (`plant_mark`, `water_mark`).
- **FARM-8** Watering a plant that was watered yesterday, and had sprouted by then, rolls for its fruit: a d100 at the Farming chance (SKILL-4, plus
  the Watering can's bonus, SKILL-10, and Luck, MAGIC-4) gives 1, straight to the Bag. The plant stays. After a missed day the next watering
  doesn't roll. There is no harvesting: an older page that asks gets 409 `not_ripe`, "Plants give their fruit when you water them now."
  *Why with the watering:* a plant never shows a fruit it then doesn't give, and it's one tap and one energy cost a day (the user, 2026-12-25).
  *How it's stored:* `fruit_day` is the day it last gave one, for its picture.
- **FARM-9** Every plant dies when its season ends: the sleep that turns the season (TIME-6) clears every plot in the same write, and its answer
  names the season (`plantsDone`) when there were any. Seeds and crops in the Bag keep.
- **FARM-12** `balance.farming.lastPlantingDay` is the last day of a season a seed can be planted: 409 `too_late`, "Too late to plant this season."
  *Why:* a later one could never bear before it dies.
- **FARM-13** Crops planted before plants bore fruit (2026-12-25) carry on as these do, with the waterings they had, until their player's season ends.
- **FARM-10** Plant all and Water all are one request each for every owned plot
  (`POST /me/field/all`), saved together: everything it set out to do happens, or nothing does. Planting is one
  chosen crop (FARM-5) and stops at the seeds, energy and uses of the can the player has. Watering waters as many thirsty crops as
  energy and the can cover (SKILL-14), Plot 1 first, and refuses with `too_tired` only when it can't
  water one. Each plant makes its own roll (FARM-8), and XP is the same as doing each
  slot by hand. A field that changed since it was read refuses with `field_changed`.
  *Why:* one request per slot took about 6 seconds for 10 crops on the phone, and a lost
  connection left the job half done.
- **FARM-11** Planting and watering one crop each cost `balance.skills.waterEnergy` for the Watering can in use (SKILL-16), and
  one of its uses: field work costs a tenth of what its like does elsewhere, and a better can makes all of it cheaper (the user's choice, 2026-12-24).
  *Why:* the user's choice (2026-12-24), so a big farm can be watered and there's energy left for the rest of the day.

## Ideas / not now

- Something for Winter to grow (offered 2026-12-25; the user chose none).
- Dead plants to clear by hand (offered and declined, 2026-12-25).
