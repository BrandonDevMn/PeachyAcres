# Creameries

Rule prefix: `CREAM` · Numbers: `balance.creamery`, `balance.food`, `balance.shops.buys.daisy` · Code:
`backend/src/game/creameries.ts`, `shared/creameries.ts`, `routes/overnight.ts` (shared with smelters) · Page:
[ux/creameries.md](../ux/creameries.md)

Walter builds creameries at the farm. Milk and one other thing go in, and the next day Mayonnaise, Cheese or
Yogurt comes out. They work just as [smelters](smelters.md) do.

- **CREAM-1** The first creamery costs `balance.creamery.firstCost` Oak Wood, Stone and Peachies, each; each one
  after doubles all three. A confirm sheet first, as for a barn (ANIMAL-1). There's no most.
- **CREAM-2** They are built in order, each named by its number, in one write with its cost: two taps at once
  build one and charge once (409 `already_have`).
- **CREAM-3** The recipes are `balance.creamery.recipes`: Milk and an Egg make Mayonnaise, Milk and Thistle (FARM-1)
  make Cheese, Milk and Honey make Yogurt. Loading an empty creamery takes one recipe's things and `loadEnergy`
  energy. They can't be taken back out. A load is named by what it makes.
- **CREAM-4** What it makes is ready once the calendar has moved on by a day (TIME-5), and waits until it's
  taken, which costs `takeEnergy` energy and empties the creamery. It always works, in every season, and
  earns no XP. The day it was loaded is stored; nothing ticks.
- **CREAM-5** Both can be asked for every creamery at once. It does as many as the recipe's things and the energy allow,
  in order, each creamery all or nothing.
- **CREAM-6** Refusals change nothing and are the smelters' (SMELT-6); something no creamery makes is 400.
- **CREAM-7** Honey has no source. Yogurt is still listed like any other recipe, and says what's missing.
  *Why:* the user's choice (2026-12-22). It isn't a bug.

Cheese and Yogurt are food (COOK-4). Mayonnaise and Honey can't be eaten. Daisy buys Mayonnaise and Cheese; nobody
buys Yogurt or Honey for now (TOWN-2).

## Ideas / not now

- Where Honey comes from: beehives Walter builds were talked about.
- Butter, cream and ice cream, and fruit yogurts.
- Salt from the mine, and dishes that use Mayonnaise (Egg Salad).
