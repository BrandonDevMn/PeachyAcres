# Smelters

Rule prefix: `SMELT` · Numbers: `balance.smelting` · Code: `backend/src/game/smelting.ts`,
`shared/smelting.ts` (what makes what), `routes/overnight.ts` (shared with creameries) · Page:
[ux/smelters.md](../ux/smelters.md)

Walter builds smelters at the farm. An ore and a Coal go in, and the next day an ingot comes out, for
tools at the workbench (CRAFT-3). Wood Planks make Coal the same way.

- **SMELT-1** The first smelter costs `balance.smelting.firstCost` Stone and as many Peachies; each one after
  doubles both. A confirm sheet first, as for a barn (ANIMAL-1). There's no most.
- **SMELT-2** They are built in order, each named by its number, in one write with its cost: two taps at once
  build one and charge once (409 `already_have`).
- **SMELT-3** The recipes are `balance.smelting.recipes`: Copper, Iron, Gold, Darksteel, Mythreal,
  Adamantine or Necronium Ore and Coal make an ingot of it, Sand and Coal make Glass (AQUA-1, ALCH-1, CRAFT-8), and Wood Planks alone make a Coal. Loading an empty smelter takes one recipe's things and
  `loadEnergy` energy. They can't be taken back out.
  *Why the API says "ore":* a load is named by its ore, `sand` or `wood-planks`, in the field older pages know (BE-7). `oak-wood`, from
  before planks, means planks (`oreOf`).
- **SMELT-4** What it makes is ready once the calendar has moved on by a day (TIME-5), and waits until it's
  taken, which costs `takeEnergy` energy and empties the smelter. It always works, in every season, and
  earns no XP. The day it was loaded is stored; nothing ticks.
- **SMELT-5** Both can be asked for every smelter at once. It does as many as the recipe's things and the energy allow,
  in order, each smelter all or nothing.
- **SMELT-6** Refusals change nothing: full already, 409 `already_full`; nothing ready, 409 `not_ready`; too
  little of something, 409 `not_enough`, saying what's missing; 409 `too_tired`; something no recipe is named
  by, 400; no such smelter, 404.

Rocky buys ingots and Glass, for less than what went in (TOWN-10).

## Ideas / not now

- Diamonds: they are cut at the workbench (CRAFT-7), not smelted.
