# Gathering: fishing, mining, foraging

Rule prefix: `GATHER` · Numbers: `balance.gathering`, `balance.skills` (success chances, SKILL) · Code:
`backend/src/game/gather.ts` (the dice), `shared/chance.ts` (the chance and the pools), `backend/src/game/fishing.ts`, `game/mining.ts`, `game/foraging.ts`, `routes/fishing.ts`,
`routes/mining.ts`, `routes/foraging.ts`, `routes/energy-action.ts`, `shared/ponds.ts`,
`shared/tunnels.ts`, `shared/woodlands.ts` · Screens: [ux/action-screens.md](../ux/action-screens.md)

Three activities that begin the same way: go to the pond, the tunnel or the woodland, spend energy, roll for a
find. Later stages (STAGE) of the mine and the woods have other things to find,
and the mine has bosses ([mine-bosses.md](mine-bosses.md)). What a cast brings is [fishing.md](fishing.md)'s.

## Places

- **GATHER-1** One place of each kind, open all year: Lazy Lure Pond, Pebblepick Tunnel and Acornwhistle Woods (the
  user's names). They belong to no season. The twelve seasonal places are kept in the shared place files for their finds and for
  old pages (GATHER-7).
- **GATHER-12** The seasonal finds can't be found for now: the uncut Bloomstone, Sunburst Ruby, Amberleaf and Frost Sapphire;
  Fairy Truffle, Golden Honeycomb, Royal Acorn and Frostcap Mushroom. Players keep the ones they have, and the shops still buy them.
  *Why:* the user's choice (2026-12-23), until they have a use again.

## A go (a cast, a swing, a forage)

- **GATHER-2** The server checks, in order: a character (404), a known place (404),
  no battle going on (409 `in_battle`), the tool, any tier (409 `no_fishing_pole` /
  `no_pickaxe` / `no_axe`: "You need a …"; with none in use, SKILL-13), and at least that tool's energy per go (409
  `too_tired`: "Too tired to fish. You need {energy} energy." and so on), then, in the mine and the woods, the stage (STAGE-7). A refusal changes nothing.
- **GATHER-3** A go costs its tool's energy (GATHER-8) whether or not it finds anything,
  wears the tool (SKILL-11) and earns XP in its skill (SKILL). The Trusty one is
  free from its shop (TOWN-4): Fishing pole from Gill, Pickaxe from Rocky, Axe from Walter.
- **GATHER-4** A d100 at or above the skill's success roll (SKILL-4, with this month's
  blessing, less STAGE-6) finds something. Below it nothing is found, and nothing else happens.
- **GATHER-5** In the mine and the woods a hit brings one find, by drawing one ticket from all the finds' at that stage (`ticketsAt` and `findsAt` in
  `shared/chance.ts`). A find has 1 ticket on the stage it opens and gains 1 a stage for `balance.gathering.climb` stages. Then, or once the next find has opened if
  that's later, it loses 1 a stage until it has none and is gone. Its chance is its tickets ÷ everyone's. The last find has no next one, so it never
  fades: both activities start with only their first find and end with only their last. Nothing else changes the pool, neither tool, level nor rune.

  | Activity | Finds, in the order they open |
  | -------- | ----------------------------------------- |
  | Mining | Stone, Coal, Copper Ore, Sand, Iron Ore, Gold Ore, Uncut Diamond, Darksteel Ore, Mythreal Ore, Adamantine Ore, Necronium Ore |
  | Foraging | Oak Wood, Honey, Maple Wood, Four-Leaf Clover, Willow Wood, Walnut, Owl Feather, Cherry Wood |

  *Why one rule for all:* no find is special, Coal too (the user's, 2026-12-28): the rule sees only how long a find has been open, never which it is. Who needs an
  older one goes back to its stages. A new find needs only the stage it opens at in `balance.gathering.opens`; the one before it then starts to fade by itself.
  *What players see:* percents, each to the nearest one, so a stage's may come to 99 or 101.
- **GATHER-6** The energy, the find and the XP are saved together in one write, or not at all; two
  goes at once never take energy below 0. The answer carries the d100, the find (`finds`, a list of one, or none on a miss), the new
  stats and the skill's progress. Gathering never moves the calendar. A go answers 200 (an
  action, nothing created at an address).
  *How:* every statement in the batch carries `energy >= cost`, so both happen or neither, with
  no read-then-write race (`routes/energy-action.ts`).
- **GATHER-7** (manual) Old pages keep working: a go at `"trout-pond"` or at a seasonal place means the open one,
  the answers keep `d6` and `d10` fields that are always null,
  and `catch` / `find` carry the same thing as `finds`.
  *Why:* installed apps run old pages until they reload (BE-7). Removing any needs a decision.

## What opens when

- **GATHER-10** In the mine and the woods, each find opens at its own stage (`balance.gathering.opens`), never a boss's. The pool is that of the stage being
  played, not the furthest reached: going back to 01 finds only the first item.
  *Why:* otherwise the easy 01 would be the best place for rare finds (the user's choice, 2026-12-22).
- **GATHER-11** The mine gives raw things only: ores, Sand, and Diamonds uncut. Bloomstone, Sunburst Ruby,
  Amberleaf and Frost Sapphire are the cut jewels: players keep the ones they have, and nothing gives more.

## Tools

- **GATHER-8** The Fishing pole, Pickaxe and Axe each come in the ten tiers (SKILL-10), and a go costs the tier's energy
  (SKILL-16). A go uses the one the player has in use for that activity
  (SKILL-13); the page never sends it.
- **GATHER-9** A hit is always 1 of one thing, whatever the tool. Better tiers cost less energy and find something more
  often (SKILL-10).
  *Why:* the user's choice (2026-12-23), together with the lower energy, so better tools mean more goes, not handfuls.

## Ideas / not now

- Cutting other jewels.
- Shares of whole percents that each find had by hand, with Coal holding at 22 and a new one opening at 10: before GATHER-5's tickets.
- A use for the woods' four seasonal finds (GATHER-12).
