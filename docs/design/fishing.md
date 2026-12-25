# Fishing

Rule prefix: `FISH` · Numbers: `balance.fishing`, `balance.shops.buys.gill` (what each fish sells for) · Code: `backend/src/game/fishing.ts`,
`routes/fishing.ts`, `shared/fish.ts` (the fish and their rarities) · Screen: [ux/fishing.md](../ux/fishing.md)

Mining and foraging climb. Fishing is a gamble, like opening a pack of cards: every cast is the same, and any of them can bring
a Mythic. What a cast needs and costs is [gathering.md](gathering.md)'s (GATHER-1 to GATHER-4, GATHER-6, GATHER-8).

- **FISH-1** Fishing has no stages. Nothing makes it harder, and every cast is the same as any other. `GET /me/stages` still says how far
  a farm once climbed, and a stage sent with a cast is ignored.
  *Why:* installed pages from when fishing had stages read and send them (BE-7).
- **FISH-2** A cast rolls up to three times, on the server: whether something bites (GATHER-4), then which rarity, then which fish.
  Every fish of that rarity in the pond is as likely as the others, Core's and the season's together.
- **FISH-3** Six rarities: Common, Uncommon, Rare, Epic, Legendary, Mythic. Their odds are `balance.fishing.rarityOdds`,
  out of the catches, not the casts. The answer to a cast says the `rarity`.
- **FISH-4** The odds are the same for everyone, always, but for a Fortune rune on the pole (MAGIC-4): Rare, Epic, Legendary and Mythic are
  each `rareTimes` as likely, and Common makes up the difference (`rarityOdds`). Level, tier and blessing change only whether something
  bites, and nothing guarantees a rarity after bad luck.
  *Why:* rare fish will always be rare (the user's choice, 2026-12-24); Fortune is the one exception (2026-12-25).
- **FISH-5** A catch is always exactly one fish.
- **FISH-6** Five sets (`FISH_SETS`): Core, and one for each season. Each has 6 Common, 5 Uncommon, 4 Rare, 3 Epic, 2 Legendary and
  1 Mythic. Gill pays the same for every fish of a rarity.

  | Set | Common | Uncommon | Rare | Epic | Legendary | Mythic |
  | --- | ------ | -------- | ---- | ---- | --------- | ------ |
  | Core | Trout, Puddle Perch, Mudpie Minnow, Pebble Dace, Acorn Chub, Button Bluegill | Clover Carp, Buttermilk Catfish, Gingham Gourami, Teapot Puffer, Dandelion Darter | Honeycomb Bream, Bluebell Betta, Quilted Discus, Rosehip Arowana | Thunder Pike, Lanternfin, Stained Glass Angelfish | Golden Peach Koi, Moonlit Sturgeon | Starfall Dragonfish |
  | Spring | Raindrop Minnow, Ladybug Chub, Mossback Loach, Robin Dace, Puddlejump Goby, Seedling Shiner | Tulip Tetra, Butterfly Barb, Umbrella Puffer, Bumblebee Loach, Eggshell Gourami | Bloom Bass, Cherry Blossom Fantail, Wisteria Guppy, Rainbow Needlefish | Peacock Killifish, Maypole Oarfish, Hummingbird Swordfish | Rosewing Swallowtail, Verdant Paddlefish | Blossomtide Leviathan |
  | Summer | Sandcastle Goby, Lemonade Minnow, Seashell Dace, Watermelon Sunfish, Popsicle Tetra, Beachball Chub | Pineapple Puffer, Cabana Angelfish, Coconut Snapper, Firefly Tetra, Hibiscus Wrasse | Sunburn Trout, Mango Tang, Tiki Triggerfish, Lagoon Parrotfish | Tidal Marlin, Solar Flare Lionfish, Volcano Grouper | Treasure Chest Boxfish, Summer Storm Sailfish | Sunfire Phoenixfish |
  | Fall | Maple Leaf Minnow, Harvest Haddock, Chestnut Carp, Scarecrow Shiner, Cranberry Chub, Cornhusk Pickerel | Candy Corn Tetra, Plaid Bass, Mushroom Puffer, Apple Cider Cichlid, Squirreltail Catfish | Pumpkin Perch, Turkeytail Gurnard, Raven Gar, Amber Arapaima | Bonfire Salmon, Haunted Anglerfish, Harvest Moonfish | Cornucopia Koi, Phantom Coelacanth | Everember Wyrmfish |
  | Winter | Snowflake Minnow, Mitten Chub, Icicle Smelt, Pinecone Dace, Cocoa Cod, Evergreen Perch | Candy Cane Killifish, Gingerbread Bream, Sweater Bass, Penguin Puffer, Mistletoe Tetra | Frostbite Flounder, Silver Bell Angelfish, Nutcracker Triggerfish, Hollyberry Fantail | Glacier Narwhalfish, Chandelier Seadragon, Blizzard Barracuda | North Star Swordfish, Snow Queen Arowana | Aurora Ray |
- **FISH-9** Core fish are in the pond all year. A season's set is there only in that season of the player's own calendar (TIME-2).
  *Why no catching up in between:* seasons loop, so a set can be finished another year (the user's choice, 2026-12-24).
- **FISH-8** Every catch is counted for the player, by fish (`fish_catches`), in the same write as the catch. The counts aren't shown.
  *Why:* a fish caught and one given look the same in the Fishe-dex (the user's choice, 2026-12-24).
- **FISH-10** A fish is in the Fishe-dex ([ux/fishe-dex.md](../ux/fishe-dex.md)) once the player has ever had one: caught, taken from a guild chest (GUILD-9),
  brought back by a dog (DOG-5), or given by an admin (ADMIN-4). It stays for good, whatever happens to the fish after. That's a row in `fish_catches`, with a count
  of 0 for one they never caught themselves. `GET /me/fish` answers the fish had; a cast says `first`, and a guild take or a dog's find `newFish`, when it's their first.
  *Why gifts count:* the user's choice, knowing guild friends could finish it for each other (2026-12-24).
- **FISH-11** Every fish has a number, in `FISHE_DEX`, set by set and from Common to Mythic in each: Core 001 to 021, Spring 022 to 042, Summer 043
  to 063, Fall 064 to 084, Winter 085 to 105. New fish go on the end, from 106, whatever their set, so no number moves (the user's choice, 2026-12-24).

(FISH-7 is retired: seasonal fish that couldn't be caught.)

## Ideas / not now

- Always a fish, or a guaranteed rarity after enough catches (both offered and declined 2026-12-24).
