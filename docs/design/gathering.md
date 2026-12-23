# Gathering: fishing, mining, foraging

Rule prefix: `GATHER` · Numbers: `balance.gathering`, `balance.skills` (success chances, SKILL) · Code:
`backend/src/game/gather.ts` (the dice), `shared/chance.ts`, `backend/src/game/fishing.ts`, `game/mining.ts`, `game/foraging.ts`, `routes/fishing.ts`,
`routes/mining.ts`, `routes/foraging.ts`, `routes/energy-action.ts`, `shared/ponds.ts`,
`shared/tunnels.ts`, `shared/woodlands.ts` · Screens: [ux/action-screens.md](../ux/action-screens.md)

Three activities that work the same way: go to this season's place, spend energy, roll for a
find. Each season has its own pond, tunnel and woodland, each with one find you can only get there. Later
stages (STAGE) have more to find.

## Places

- **GATHER-1** Each season opens one place of each kind; only that one can be used:

  | Season | Pond (own fish) | Tunnel (own jewel) | Woodland (own discovery) |
  | ------ | --------------- | ------------------ | ------------------------ |
  | Spring | Puddlewick Pond (Bloom Bass) | Sproutstone Tunnel (Bloomstone) | Blossomwood Grove (Fairy Truffle) |
  | Summer | Sizzlewater Pond (Sunburn Trout) | Sizzlepeak Tunnel (Sunburst Ruby) | Sizzleleaf Forest (Golden Honeycomb) |
  | Fall | Tumbleleaf Pond (Pumpkin Perch) | Crumblebrook Tunnel (Amberleaf) | Tumbletwig Woods (Royal Acorn) |
  | Winter | Shiverdeep Pond (Frostbite Flounder) | Shiverrock Tunnel (Frost Sapphire) | Shiverpine Forest (Frostcap Mushroom) |

  Names, one-line descriptions and the user's longer descriptions are in the shared place files.
  Foraging works in Winter too, when nothing can be planted.

## A go (a cast, a swing, a forage)

- **GATHER-2** The server checks, in order: a character (404), a known place (404), this season's
  place (409 `out_of_season`, "This pond is closed until {Season}." and likewise for tunnels and
  woodlands), no battle going on (409 `in_battle`), the tool, any tier (409 `no_fishing_pole` /
  `no_pickaxe` / `no_axe`: "You need a …"; with none in use, SKILL-13), and at least that tool's energy per go (409
  `too_tired`: "Too tired to fish. You need {energy} energy." and so on), then the stage (STAGE-7). A refusal changes nothing.
- **GATHER-3** A go costs its tool's `energyPerGo` (GATHER-8) whether or not it finds anything or
  starts a battle, wears the tool (SKILL-11) and earns 1 XP in its skill (SKILL). The Wooden one is
  a free starter from its shop (TOWN): Fishing pole from Gill, Pickaxe from Rocky, Axe from Walter.
- **GATHER-4** First a d100 at or above the skill's success roll (SKILL-4, with this month's
  blessing, less STAGE-6) finds something, and no monster can turn up. Below it nothing is found, and a d20
  decides whether a monster turns up (COMBAT-1): then the energy and XP are spent once and the
  battle starts.
- **GATHER-5** On a hit, every resource die open at the stage being played (GATHER-10) is rolled once. A die's
  highest number finds its item, so one hit can bring several. The main item's die is a d1: every hit finds it.

  | Activity | Dice, in order (`balance.gathering.dice`: the stage each opens at and its sides) |
  | -------- | ----------------------------------------- |
  | Fishing | Trout, then the pond's own fish |
  | Mining | Stone, Coal, Iron Ore, Gold Ore, the tunnel's own jewel (uncut), Uncut Diamond |
  | Foraging | Oak Wood, Honey, then the woodland's own discovery |

  June, July and August make the seasonal die find more often (TIME-8).
- **GATHER-6** The energy, everything found and the XP are saved together in one write, or not at all; two
  goes at once never take energy below 0. The answer carries the d100, the finds (none on a miss), the new
  stats and the skill's progress. Gathering never moves the calendar. A go answers 200 (an
  action, nothing created at an address).
  *How:* every statement in the batch carries `energy >= cost`, so both happen or neither, with
  no read-then-write race (`routes/energy-action.ts`).
- **GATHER-7** (manual) Old pages keep working: a cast for `"trout-pond"` means this season's pond,
  the answers keep `d6` and `d10` fields that are always null,
  and `catch` / `find` carry only the main item (`finds` has them all).
  *Why:* installed apps run old pages until they reload (BE-7). Removing any needs a decision.

## Resource dice

- **GATHER-10** Each die opens at its own stage and stays open at every later one. The dice follow the stage being
  played, not the furthest reached: going back to 1-1 finds only the main item.
  *Why:* otherwise the easy 1-1 would be the best place for rare finds (the user's choice, 2026-12-22).
  *Why seasonal finds start at 3-1:* the user's choice, knowing that a new player with Wooden tools can't get there
  in one season.
  *Why finds open at stages 1 and 5 of a world:* so there's something new every few stages (the user, 2026-12-23). Mining
  has one at each up to 3-5; foraging and fishing have gaps, and nothing opens from 4-1, until the user has more items.
- **GATHER-11** The mine gives raw things only: ores, and jewels and Diamonds uncut. Bloomstone, Sunburst Ruby,
  Amberleaf and Frost Sapphire are the cut jewels: players keep the ones they have, and nothing gives more.

## Tools

- **GATHER-8** The Fishing pole, Pickaxe and Axe each come in five tiers: Wooden, Stone, Iron,
  Gold, Diamond (`shared/tools.ts`), each with its own `energyPerGo` and `findDie` in
  `balance.gathering.tools`. A go uses the one the player has in use for that activity
  (SKILL-13); the page never sends it.
- **GATHER-9** A find of Trout, Stone or Oak Wood gives 1 to the tool's `findDie`, each equally
  likely. All other finds are always 1 each. Better tiers also
  find something more often (SKILL-10).
  *Why rare finds stay at 1:* they are worth too many Peachies to come in handfuls (the user's choice).

## Ideas / not now

- Cutting raw jewels (their names leave room for it).
