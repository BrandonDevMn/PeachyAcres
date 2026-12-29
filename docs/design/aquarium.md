# The aquarium

Rule prefix: `AQUA` · Numbers: `balance.aquarium` · Code: `backend/src/routes/aquarium.ts`, `shared/fish.ts` (what's
a fish) · Page: [ux/aquarium.md](../ux/aquarium.md)

Walter builds an aquarium at the farm. Players put fish from their Bag in it and watch them swim. It takes Glass,
smelted from Sand and Coal (SMELT-3). It's only to look at: no pay and no bonus (the user's choice, 2026-12-23). Guildmates can look too (GUILD-8).

- **AQUA-1** Walter builds one aquarium per farm, for `balance.aquarium.cost` Wood Planks, Glass and Peachies, just as he
  does a workbench (CRAFT-1, CRAFT-2). A second is 409 `already_have`; two taps at once build one and charge once.
- **AQUA-2** It holds `balance.aquarium.capacity` fish, any mix, several of one kind too.
  *Why the tables carry a tank number that's always 1:* the user will probably add more tanks later.
- **AQUA-3** Any item that is a fish can go in. What's a fish is one shared list, `FISH`, which the Bag's Fish category
  uses too, so a new fish works here with nothing else to change. Cooked Fish is food, not a fish.
- **AQUA-4** Adding takes 1 or more of one fish from the Bag and puts them in the tank in one write, all or none, never more than there's room for. Taking out does the
  reverse with 1, the one of its kind that has been in longest first. Both are free: no energy, no XP, and time doesn't move.
- **AQUA-5** Fish never die, need no food, and stay until taken out. A fish in the tank isn't in the Bag: it can't be
  sold, cooked or given until it's taken out.
- **AQUA-6** Refusals change nothing: no aquarium, 409 `no_aquarium`; full, or too little room, 409 `already_full`; too few of that fish in the
  Bag, 409 `not_enough`; not a fish, 400; no such fish in the tank, 404.

## Ideas / not now

- More tanks, or a bigger one.
- Something for having fish in it: a few Peachies a day, a reward for each new kind, or a Fishing bonus.
