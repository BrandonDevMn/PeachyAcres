# Alchemy stands

Rule prefix: `ALCH` · Numbers: `balance.alchemy`, `balance.food` · Code: `backend/src/game/alchemy.ts`, `shared/alchemy.ts` (what makes
what), `routes/overnight.ts` (shared with smelters) · Page: [ux/alchemy.md](../ux/alchemy.md)

Brewce Charmwell sells alchemy stands (TOWN-2). A few things go in, and the next day a potion comes out.

- **ALCH-1** The first stand costs `balance.alchemy.firstCost` Glass, Stone and Peachies; each one after doubles all three. A confirm
  sheet first, as for a barn (ANIMAL-1). There's no most.
- **ALCH-2** Everything else works as a smelter does: bought in order, one write, one charge (SMELT-2); ready once the calendar has moved on by
  a day, and waiting until it's taken (SMELT-4); one stand or all of them (SMELT-5); and the same refusals (SMELT-6). Loading takes
  `loadEnergy` energy and taking `takeEnergy`.
- **ALCH-3** The recipes are `balance.alchemy.recipes`: a Health Potion, from Coal, a Glass Bottle (CRAFT-8) and any one Common fish (FISH-3).
  The player picks which fish (`with` in the request); with none sent it's a Trout. Anything else is 400.
- **ALCH-4** A Health Potion gives health and no energy (`balance.food`). It is food in every rule (COOK-4 to COOK-6, COMBAT-7), but the page
  says "Drink", and one that would add nothing is refused with "Your health is full."

Brewce buys potions, for less than what goes in them (TOWN-10).

## Ideas / not now

- More potions (the user, 2026-12-24: "the only magic potion you can make" for now).
