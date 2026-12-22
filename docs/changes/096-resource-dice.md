# 096 Resource dice, raw ores and jewels, and the reclaimed action screen

**Status:** Approved (2026-12-22). Waiting for the user's 8 pictures before any code.
**Touches:** `docs/design/gathering.md`, `stages.md`, `town.md`, `items.md`, `time.md`, `docs/ux/action-screens.md`,
`app-shell.md`, `design-system.md`, library books, `balance.gathering`, `balance.shops.buys`. No migration.

## Goal

Later stages bring more kinds of finds, so climbing pays off. The action stage takes the banner's place, and the
space goes to a card that explains the chance and shows what can be found, now and later.

## Rules

- **GATHER-5** (changed) On a hit, every resource die open at the stage being played (GATHER-10) is rolled once.
  A die's highest number finds its item, so one hit can bring several items. The main item's die is a d1: every
  hit finds it.

  | Activity | Dice, in order (`balance.gathering.dice`) |
  | -------- | ----------------------------------------- |
  | Fishing | Trout, then the pond's own fish |
  | Mining | Stone, Coal, Iron Ore, Gold Ore and the tunnel's own jewel (uncut), Uncut Diamond |
  | Foraging | Oak Wood, then the woodland's own discovery |

- **GATHER-9** (changed) A find of Trout, Stone or Oak Wood gives 1 to the tool's `findDie`, each equally likely.
  Everything else is always 1.
- **GATHER-10** (new) Each die opens at its own stage and stays open at every later one. The dice follow the stage
  being played, not the furthest reached: going back to 1-1 finds only the main item.
  *Why:* otherwise the easy 1-1 would be the best place for rare finds (the user's choice, 2026-12-22).
- **GATHER-11** (new) The mine gives raw things only: ores, and jewels and Diamonds uncut. Bloomstone, Sunburst
  Ruby, Amberleaf and Frost Sapphire are the cut jewels: players keep the ones they have, and nothing gives more.
- **STAGE-3** (changed) A stage changes the chance of a find (STAGE-6) and which dice are rolled (GATHER-10). Not
  the costs or the d20 for a monster, and clearing one gives no reward of its own.
- **TOWN-2** (changed, Rocky) Buys Stone, Coal, ores, and uncut jewels and Diamonds. Nobody buys cut jewels.
- **TIME-8** (changed) June, July and August make the seasonal die find more often, once it's open:
  all three on a d10 of `rareFrom`+ (20% instead of 10%). `juneSeasonalFishFrom` goes, and June's
  `BLESSING_TEXT` says the new odds.
- **ACT-1** (changed) The action stage takes the banner's place under the title: the character's 4 frames (DS-9)
  play in front of the place's own scene. These pages have no separate banner.
- **SHELL-16** (changed) adds: Ponds, tunnels and woodlands show the action stage instead (ACT-1).
- **DS-9** (changed) drops "never inside the banner" for these pages.
- **ACT-4** (changed) Lists everything the latest hit found, each with its picture, name and "×{n}", and one toast
  for them all.
- **ACT-13** (new) The chance card says why the chance is what it is, one line each: the base, the skill's level, the
  tool in use, this month's blessing if it helps, and what the stage takes off. The lines add up to the button's
  chance, with a line for the limit when one applies.
- **ACT-14** (new) Below that, every find with its odds on a hit, as a percent. One that isn't open yet is dimmed and
  says where it opens: "Coal · from stage 1-5". Dice are never shown (ACT-7).

## Numbers

All the user's (2026-12-22), except the seasonal fish's 50 and June's 20%: Claude's picks, so all three seasonal
finds match (the user: "adjust the prices you think we should").

| Item | Opens at | Die | On a hit | Rocky pays |
| ---- | -------- | --- | -------- | ---------- |
| Trout, Stone, Oak Wood | 1-1 | d1 | 100% | as now |
| Coal | 1-5 | d2 | 50% | 5 |
| Iron Ore | 2-1 | d3 | 33% | 10 |
| Gold Ore | 3-1 | d6 | 17% | 25 |
| Uncut seasonal jewel | 3-1 | d10 | 10% | 50 |
| Seasonal discovery | 3-1 | d10 | 10% | Walter, as now |
| Seasonal fish | 3-1 | d10 | 10% | Gill, 50 (20 now) |
| Uncut Diamond | 3-5 | d20 | 5% | 100 |

The user chose 3-1 for seasonal finds after seeing that new players with Wooden tools can't reach it in one season
(simulated: about 58 game days with all energy on one activity; about 16 at level 5 with a Diamond tool).

## Tech notes

- 8 new items: `coal`, `iron-ore`, `gold-ore`, `uncut-diamond`, `uncut-bloomstone`, `uncut-sunburst-ruby`,
  `uncut-amberleaf`, `uncut-frost-sapphire`. The old jewel ids stay.
- Several finds in one go: the answer gains a list (add only, BE-7). Old pages keep reading the single find, which
  carries the main item. All finds are saved in the go's one write (GATHER-6).
- A hit still counts as one catch, however many items it brings (STAGE-2).
- The scene art is reused behind the character (the user's choice), so check no scene hides them.

## Acceptance

- Screenshots of a pond, tunnel and woodland: the character is clear against the scene, nothing is cut off.
- 8 item pictures from the user.

## Art request (sent to the user 2026-12-22)

48 × 48 pixel art, at most 32 colours, dark brown outline (#34241C), light from the top left, magenta (#FF00FF)
background. The uncut gems are one set: rough, cloudy crystal partly stuck in grey-brown rock, no polished facets.

- `item-coal`: a chunky lump of black coal with soft grey glints
- `item-iron-ore`: grey rock with rusty orange-brown iron veins
- `item-gold-ore`: grey rock with bright yellow gold veins and flecks
- `item-uncut-diamond`: pale icy-blue crystal in rock
- `item-uncut-bloomstone`: soft-pink crystal in rock
- `item-uncut-sunburst-ruby`: red-orange crystal in rock
- `item-uncut-amberleaf`: golden-amber crystal in rock
- `item-uncut-frost-sapphire`: deep-blue crystal in rock

## Open questions

None.
