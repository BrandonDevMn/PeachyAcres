# Farm page, Plots and the field

Rule prefix: `FARMUI` · Code: `frontend/src/components/FieldScreen.tsx`, `PlotsScreen.tsx`,
`FarmEditSheet.tsx`, the farm page in `src/App.tsx` · Game rules:
[design/farming.md](../design/farming.md), animals: [design/animals.md](../design/animals.md)

The farm page is a banner and the farm's stats; Plots lists the plots, and each opens its field.

## Farm page

- **FARMUI-1** The farm page (the launcher's Farm tile, titled with the farm's name) is the farm's
  profile: the banner, then its stats: "Day {n} on the farm" (the day count + 1), plots owned
  ("2 plots"), barns with their cows ("1 barn · 2 cows"), coops with their chickens, and dogs. A
  stat the game couldn't read is left out. No rows: Plots, Barns, Coops, Dogs, Sleep and Mail are
  launcher tiles (SHELL-14). The banner shows the farm's picture with a pencil
  (PLAYER-8) and the season's line ("Strawberries grow in Spring" and the crop's description, or
  "Winter: the ground is frozen" / "Nothing grows until Spring."), on a tint for the farm's look
  (cottage green, tech dome blue-grey, swamp hut moss, desert oasis sand; unknown looks use the
  cottage tint). The tint means nothing for the game.
- **FARMUI-2** Plots lists each plot with its status ("{n} ripe", "{n} need water", "Growing" or
  "Empty"), then "Buy Plot N" with its price and a confirm sheet; with too little Gold the row is
  greyed out and says how much is needed. A plot's page is "Plot N" and goes back to Plots.

## The field

- **FARMUI-3** A 5 × 2 grid of slots with the crop pictures (soil, sprout, the plant after half its
  days, ripe). Each slot has one badge so its state reads without colour (DS-18): none when empty;
  a blue drop when it needs water today; a green check when watered; a gold star and a soft gold
  ring when ripe. In Winter every slot shows frosted soil and a snowflake. Growing slots show
  "{watered}/{days}".
- **FARMUI-4** Tapping a slot opens its sheet:
  - empty: "Plant {crop}", "You have {n} {seeds}" and Plant; with no seeds "Buy seeds from
    Petunia" (goes there); in Winter "The ground is frozen until Spring." with Go fishing and Go
    mining; planted late, a warning of the days left this season;
  - growing: the crop, a progress bar "{n} of {days} days", and "Water ({energy} energy)" or
    "Watered today. Come back tomorrow.";
  - ripe: "{crop} is ready!" and Harvest.
  The sheet closes after the action and the slot changes. If the Bag can't be read, Plant shows
  without a count.
- **FARMUI-5** Under the field, "Water all ({n} need water)" with "{energy} energy each", greyed out
  with "Nothing needs water" when none do. With too little energy, Water all and the sheet's Water
  are greyed out with "Out of energy. Sleep to fill it up."
- **FARMUI-6** Plant, water and harvest show toasts ("+1 Strawberry", "−1 Strawberry seeds",
  "Watered 3 plants", DS-11).

## Ideas / not now

- None yet.
