# The kitchen and food

Rule prefix: `COOK` · Numbers: `balance.kitchen`, `balance.food` · Code: `backend/src/game/crafting.ts`,
`game/food.ts`, `shared/food.ts`, `routes/workbench.ts` (`KITCHEN`), `routes/meals.ts` · Page:
[ux/workbench.md](../ux/workbench.md) · Eating in the Bag: [ux/bag-and-you.md](../ux/bag-and-you.md)

A second place to make things: Walter builds a kitchen at the farm, and there Coal and food from the farm
become dishes that give back health and a little energy.

## The kitchen

- **COOK-1** Walter builds one kitchen per farm for `balance.kitchen.cost`, just as he does a workbench
  (CRAFT-1, CRAFT-2). It's kept on its own: neither needs the other.
- **COOK-2** The recipes are `balance.kitchen.recipes`: Scrambled Eggs, from Coal and an Egg. Everyone with a
  kitchen knows them all.
- **COOK-3** Cooking takes the ingredients and `balance.kitchen.energy` and always works, just as crafting does
  (CRAFT-4, CRAFT-6), with 409 `no_kitchen` for none built.

## Eating

- **COOK-4** Eating takes one of a food from the Bag and adds its `balance.food` health and energy, never past
  this month's maximums; the answer says what it really added. The food and what it gives move in one
  write, so two taps at once never eat one twice. It doesn't move time and earns no XP.
- **COOK-5** With health and energy both at their maximum, eating is refused (409 `not_hungry`) and nothing is
  taken. With only one of them full it's allowed.
- **COOK-6** In a battle, eating is a turn (COMBAT-7), so the Bag refuses it (409 `in_battle`). Something
  that isn't food is 400; none left is 409 `not_enough`.
  *Why:* eating from the Bag for free would out-heal any monster.

Nobody buys food for now (TOWN-2).

## Ideas / not now

- More dishes (the user, 2026-12-22: "right now the only recipe is" Scrambled Eggs).
