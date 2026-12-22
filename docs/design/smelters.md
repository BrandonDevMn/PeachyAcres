# Smelters

Rule prefix: `SMELT` · Numbers: `balance.smelting` · Code: `backend/src/game/smelting.ts`,
`shared/smelting.ts` (which ore makes what), `routes/smelters.ts` · Page:
[ux/smelters.md](../ux/smelters.md)

Walter builds smelters at the farm. An ore and a Coal go in, and the next day an ingot comes out, for Iron
and Gold tools at the workbench (CRAFT-3).

- **SMELT-1** The first smelter costs `balance.smelting.firstCost` Stone and as many Peachies; each one after
  doubles both. A confirm sheet first, as for a barn (ANIMAL-1). There's no most.
- **SMELT-2** They are built in order, each named by its number, in one write with its cost: two taps at once
  build one and charge once (409 `already_have`).
- **SMELT-3** Loading an empty smelter takes `ore` of one ore, `coal` Coal and `loadEnergy` energy. Iron Ore
  makes an Iron Ingot, Gold Ore a Gold Ingot. An ore can't be taken back out.
- **SMELT-4** The ingot is ready once the calendar has moved on by a day (TIME-5), and waits until it's
  taken, which costs `takeEnergy` energy and empties the smelter. It always works, in every season, and
  earns no XP. The day it was loaded is stored; nothing ticks.
- **SMELT-5** Both can be asked for every smelter at once. It does as many as the ore, Coal and energy allow,
  in order, each smelter all or nothing.
- **SMELT-6** Refusals change nothing: full already, 409 `already_full`; nothing ready, 409 `not_ready`; too
  little ore or Coal, 409 `not_enough`, saying what's missing; 409 `too_tired`; something that isn't an ore,
  400; no such smelter, 404.

Nobody buys ingots for now (TOWN-2).

## Ideas / not now

- Smelters for Diamonds: Diamond tools are only sold in shops.
