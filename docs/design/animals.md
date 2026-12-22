# Animals: barns, cows, coops, chickens

Rule prefix: `ANIMAL` · Numbers: `balance.animals`, prices for milk and eggs `balance.shops.buys.daisy`
· Code: `backend/src/game/barns.ts`, `game/livestock.ts`, `routes/barns.ts`, `routes/livestock.ts`,
`frontend/src/components/CarpenterScreen.tsx`, `CowShop.tsx`, `BarnsScreen.tsx`,
`frontend/src/carpenter.ts` and `merchants.ts` (Walter's and Daisy's words, verbatim; animal names
in `game/livestock.ts`) · Dogs: [dogs.md](dogs.md) · Farm page: [ux/farm.md](../ux/farm.md)

Walter Wall builds barns and coops; Daisy Grazer sells cows and chickens and buys their milk and
eggs. Animals eat from a trough at night and give something each day. Both are the user's
characters.

## Buildings

- **ANIMAL-1** Walter builds barns and coops, counted separately. Barn 1 costs
  `balance.animals.firstBarnCost` and Coop 1 `firstCoopCost` Oak Wood, Stone and Peachies; each next one
  of its kind doubles all three; no limit. A confirm sheet first ("Build Barn N for {wood} Oak Wood, {stone} Stone and
  {gold} Peachies?"). Short of anything, the button is greyed out with what's missing ("You need {n} more
  Stone").
- **ANIMAL-2** Building takes the wood, stone and Peachies and adds the building in one write; the
  request names the building, so a repeated tap builds one and charges once.
- **ANIMAL-3** Each barn has `perBuilding` stalls and each coop `perBuilding` nest boxes, and each
  has one trough. Players start with none; the farm's Barns and Coops rows appear with the first.

## Buying animals

- **ANIMAL-4** Daisy sells a cow for `cowPrice` and a chicken for `chickenPrice` Peachies, one at a
  time, into the first open stall or nest (lowest building with room). No building: "Build a barn
  first. Walter Wall builds them." (coop likewise); all full: "Your barns are full." /
  "Your coops are full." Animals aren't Bag items and can't be sold.
- **ANIMAL-5** A new animal gets a random name from the user's list; it can be renamed any time
  (PLAYER-4's rules; names can repeat). It can move, free, to another building of its kind with
  room, keeping today's fed and collected state.

- **ANIMAL-11** Buying a cow or a chicken asks first, in a sheet: "Buy a cow for {price} Peachies?"
  ("Buy a chicken …") with "Buy" and "Not now". Not now, tapping outside or Escape buys nothing.
- **ANIMAL-12** After a chicken is bought Daisy says her chicken line (`DAISY_CHICKENS` in
  `merchants.ts`; Claude's words, at the user's request).

## Feeding and collecting

- **ANIMAL-6** Filling a trough takes `troughFeed` Feed from the Bag and `fillEnergy` energy;
  filling a full trough is refused ("Already full").
- **ANIMAL-7** Sleeping (TIME-5) marks every animal in a building with a full trough as fed for the
  new day, and empties those troughs. An animal bought today can give tomorrow if its trough is
  filled tonight.
- **ANIMAL-8** Milking a cow or gathering from a chicken needs a Milk pail (any tier), costs `collectEnergy`
  energy, works once per animal per day, and earns Ranching XP (SKILL-2). A fed animal gives 1 Milk
  or 1 Egg on a d100 at the Ranching chance (SKILL-4, plus the
  pail's bonus, SKILL-10); an unfed one never does. Energy is spent
  either way. No monster roll. "Milk all" / "Gather all" per building does every animal not done
  today, as far as energy and the pail go (SKILL-14). Each one wears the pail (SKILL-11). December adds to the chance (TIME-8).
- **ANIMAL-13** The barn and coop pages say how feeding works with the real chance: "A fed cow gives
  milk 63% of the time (your Ranching chance)." ("A fed chicken lays an egg …"), or "at your Ranching
  chance" when the page doesn't know it yet.

## Screens

- **ANIMAL-9** A building's card: the stalls or nests (the animal's picture
  and name, or "Empty stall" / "Empty nest", and whether it's been done today), and the trough
  (Full or Empty) with Fill. Tapping an animal opens a sheet with Milk / Gather, Rename and Move.
- **ANIMAL-10** Walter's Buy tab, under his Axes and the workbench (CRAFT-1), has a card per kind, "Build Barn N" and "Build Coop N" (and kennels,
  DOG). Daisy's Buy tab: the Milk pails, Feed with − / + (TOWNUI-4), then the cow and the chicken,
  each greyed with why (no building, full, Peachies). Her Sell tab buys milk and eggs (TOWN-3).

## Ideas / not now

- Selling animals (no, for now: 2026-12-19).
