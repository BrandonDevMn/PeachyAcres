# Gathering: fishing, mining, foraging

Rule prefix: `GATHER` · Numbers: `balance.gathering`, `balance.skills` (success chances, SKILL) · Code:
`backend/src/game/fishing.ts`, `game/mining.ts`, `game/foraging.ts`, `routes/fishing.ts`,
`routes/mining.ts`, `routes/foraging.ts`, `routes/energy-action.ts`, `shared/ponds.ts`,
`shared/tunnels.ts`, `shared/woodlands.ts` · Screens: [ux/action-screens.md](../ux/action-screens.md)

Three activities that work the same way: go to this season's place, spend energy, roll for a
find. Each season has its own pond, tunnel and woodland, each with one find you can only get there.

## Places

- **GATHER-1** Each season opens one place of each kind; only that one can be used:

  | Season | Pond (own fish) | Tunnel (own jewel) | Woodland (own discovery) |
  | ------ | --------------- | ------------------ | ------------------------ |
  | Spring | Puddlewick Pond (Bloom Bass) | Sproutstone Tunnel (Bloomstone) | Blossomwood Grove (Fairy Truffle) |
  | Summer | Sizzlewater Pond (Sunburn Trout) | Sizzlepeak Tunnel (Sunburst Ruby) | Sizzleleaf Forest (Golden Honeycomb) |
  | Fall | Tumbleleaf Pond (Pumpkin Perch) | Crumblebrook Tunnel (Amberleaf) | Tumbletwig Woods (Royal Acorn) |
  | Winter | Shiverdeep Pond (Frostbite Flounder) | Shiverrock Tunnel (Frost Sapphire) | Shiverpine Forest (Frostcap Mushroom) |

  Names, one-line descriptions and the user's longer descriptions are in the shared place files.
  Foraging works in Winter too, when the farm is frozen.

## A go (a cast, a swing, a forage)

- **GATHER-2** The server checks, in order: a character (404), a known place (404), this season's
  place (409 `out_of_season`, "This pond is closed until {Season}." and likewise for tunnels and
  woodlands), no battle going on (409 `in_battle`), the tool (409 `no_fishing_pole` / `no_pickaxe`
  / `no_axe`: "You need a …"), and at least `balance.gathering.energyPerGo` energy (409
  `too_tired`: "Too tired to fish. You need {energy} energy." and so on). A refusal changes nothing.
- **GATHER-3** A go costs `balance.gathering.energyPerGo` energy whether or not it finds anything,
  and earns 1 XP in its skill (SKILL). Tools are never used up; each is a free starter from its shop
  (TOWN): Fishing pole from Gill, Pickaxe from Rocky, Axe from Timber.
- **GATHER-4** First a d100 at or above the skill's success roll (SKILL-4, with this month's
  blessing) finds something, and no monster can turn up. Below it nothing is found, and a d20
  decides whether a monster turns up (COMBAT-1): then the energy and XP are spent once and the
  battle starts.
- **GATHER-5** On a find:
  - fishing: a d6 at or above `balance.gathering.pondFishFromD6` is the pond's own fish, else a
    Trout (in June the second roll is a d100 instead, TIME-8);
  - mining: a d10 at or above `balance.gathering.rareFromD10` is the tunnel's jewel, else Stone;
  - foraging: a d10 at or above `balance.gathering.rareFromD10` is the woodland's discovery, else
    Oak Wood.
- **GATHER-6** The energy, the find and the XP are saved together in one write, or not at all; two
  goes at once never take energy below 0. The answer carries the rolls, the find (or null), the new
  stats and the skill's progress. Gathering never moves the calendar. A go answers 200 (an
  action, nothing created at an address).
  *How:* every statement in the batch carries `energy >= cost`, so both happen or neither, with
  no read-then-write race (`routes/energy-action.ts`).
- **GATHER-7** (manual) Old pages keep working: a cast for `"trout-pond"` means this season's pond,
  and the swing answer keeps a `d6` field that is always null.
  *Why:* installed apps run old pages until they reload (BE-7). Removing either needs a decision.

## Ideas / not now

- Better tools: less energy, better odds (mentioned 2026-12-18).
