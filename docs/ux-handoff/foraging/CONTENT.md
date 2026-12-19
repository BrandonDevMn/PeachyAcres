# Approved content

Activity: Foraging. Destination: The Woods, accessible from Crossroads / Explore. Starting tool: Wooden-handled Axe. Common resource: Oak Wood. Primary action: Forage.

| Season | Woodland | Exclusive discovery | Visual identity |
|---|---|---|---|
| Sprong | Blossomwood Grove | Fairy Truffle | Pink blossoms, wildflowers, moss, magical mushrooms |
| Soomer | Sizzleleaf Forest | Golden Honeycomb | Dense green oak canopy, bees, golden sunlight |
| Fumble | Tumbletwig Woods | Royal Acorn | Orange leaves, acorns, golden woodland floor |
| Winturr | Shiverpine Forest | Frostcap Mushroom | Snowy pines, frozen branches, blue mushrooms |

Foraging is available in all four seasons, including Winturr when farming is dormant. Oak Wood is the ordinary reward in every woodland. Each woodland has a chance to yield its exclusive discovery. Match existing mining reward semantics (additional versus replacement reward) after inspecting the code; do not silently change other activities.

## Merchant
Timber McStump — A burly, good-natured lumberjack who buys wood and unusual woodland discoveries. Timber claims he can identify any tree by licking its bark. He is terrified of squirrels and refuses to explain why.

Catchphrase: “Wood you like to make a deal?”

Timber buys Oak Wood and all four discoveries. If existing merchant conventions support tool purchases, make the starting axe obtainable through the equivalent established flow. Do not automatically grant or charge for an axe without checking existing starter-tool rules.

## Future scope (not part of this feature)
Wood and stone may eventually be used for construction, crafting, farm expansion and decoration. Do not implement these systems now.
