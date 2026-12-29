# Crafting: the workbench

Rule prefix: `CRAFT` · Numbers: `balance.crafting` · Code: `backend/src/game/crafting.ts`,
`routes/workbench.ts` · Page: [ux/workbench.md](../ux/workbench.md) · Tools: [skills.md](skills.md)

Players who gather can make their own tools. Walter Wall builds a workbench at the farm, and there
Wood Planks, Stone or ingots, and energy become tools. The kitchen ([kitchen.md](kitchen.md)) works the same way.

## The workbench

- **CRAFT-1** Walter builds one workbench per farm, for `balance.crafting.workbenchCost` Oak Wood, Stone
  and Peachies. A confirm sheet first ("Build Workbench for {wood} Oak Wood, {stone} Stone and {gold}
  Peachies?"). Short of anything, the button is off and says what's missing (as ANIMAL-1). It never wears
  out, and once it's built Walter stops offering it.
  *Why Oak Wood and not planks:* planks are sawn at a workbench, so nobody could build their first (2026-12-28).
- **CRAFT-2** Building takes the materials and Peachies and adds the workbench in one write. A second is 409
  `already_have`; two taps at once build one and charge once.

## Recipes

- **CRAFT-3** A recipe is a list of materials, an energy cost and the one item it makes
  (`balance.crafting.recipes`, `energy`). The recipes are six tools (Fishing pole, Pickaxe,
  Axe, Watering can, Sword and Milk pail) in every tier but Trusty. Above Stone they take ingots (SMELT), or
  Diamonds, where the Stone one takes Stone. Armor has a recipe in each of its nine tiers, and takes only its material (the user, 2026-12-23). Everyone with a workbench knows them all.
- **CRAFT-7** Diamonds are cut here too, from 1 Uncut Diamond each. It's a craft like any other (CRAFT-4): the same energy, and it
  always works.
  *Why no risk of breaking one:* they're rare, and a tool takes several (2026-12-23).
- **CRAFT-8** Two things for alchemy and magic are made here as well: a Glass Bottle from a Glass (ALCH-3), and Paper from 1 Wood Planks (MAGIC-2).
- **CRAFT-9** Any wood (`WOODS` in `shared/swaps.ts`: Oak, Maple, Willow, Cherry) is sawn into Wood Planks here, one for one, for `planksEnergy` energy: none. The
  request says which (`with`) and how many (`quantity`, up to `mostPlanks`), all or nothing. Every other recipe makes one at a time, and asking for more is 400.
  *Why free:* the user's choice: a barn takes 150.
- **CRAFT-10** Everything made of wood takes Wood Planks: tools, Paper, Coal (SMELT-3), every building but the workbench (CRAFT-1), the magic table, the town goal
  (COMM-1) and jobs (NEWS-2). Oak Wood by itself only builds the workbench and is sawn.
- **CRAFT-4** Crafting takes the materials and energy and adds the item in one write, so two taps at once
  never spend what isn't there. It always works: no roll. It doesn't move time and earns no XP.
- **CRAFT-5** A crafted tool is the same as a bought one: full durability (SKILL-11), any number owned, and
  put in use only if the player has none of its kind (SKILL-13).
  Apart from Iron ones (TOWN-7), making them is the only way to get them.
- **CRAFT-6** Refusals: no workbench, 409 `no_workbench`; too few materials, 409 `not_enough`, saying what's
  missing; too little energy, 409 `too_tired`; an unknown recipe, 400.

## Ideas / not now

- More recipes that unlock later (the user, 2026-12-22: "we'll get there").
