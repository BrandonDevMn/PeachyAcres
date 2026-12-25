# 170 A line about everything

**Status:** Draft, waiting for the user's review of the lines
**Touches:** `docs/design/library.md`, `frontend/src/wiki/` (a new `lines.ts`)

## Goal

The user (2026-12-24): each item, fish and monster gets a short, playful line in the library. Claude writes them, the user reviews the list before any go in.

## Rules

- **LIB-15** (new) Every item, fish and monster's page starts with one line about it, in `src/wiki/lines.ts`. A tool's is its material's line and its kind's
  together. The crops keep the lines they have. A test fails if one is missing. None of them states a rule or a number.

## The lines

### Bosses

- **Hissy Fitz:** Has tried every conditioner in Peachyville. The snakes hate all of them.
- **Rusty Hinges:** You'll hear him coming. You'll hear him sitting down, too.
- **Scorchibald:** Toasts his own marshmallows. Has never once shared.
- **Seymour Lots:** Has one eye, and it's on your lunch.
- **Sir Mortimer Gloom:** Died years ago and hasn't stopped mentioning it.
- **Count Snackula:** Strictly after midnight, strictly crumbs in the coffin.
- **Tara Rasque:** Part lion, part turtle, part scorpion. All attitude.
- **Lichard:** Hasn't slept in nine hundred years and it shows.

### Dungeon monsters

- **Rattlebones:** All bark, no skin.
- **Pond Serpent:** Moved to the dungeon for the damp.
- **Sasquatch:** Gives excellent hugs. That's the problem.

### Core fish

- **Trout:** The fish you picture when someone says fish.
- **Puddle Perch:** Perfectly happy in water you could step over.
- **Mudpie Minnow:** Looks like dessert. Isn't.
- **Pebble Dace:** Skips across the pond if you throw it. Please don't.
- **Acorn Chub:** Squirrels keep trying to bury it.
- **Button Bluegill:** Goes missing from shirts everywhere.
- **Clover Carp:** Three fins, usually. Four is lucky.
- **Buttermilk Catfish:** Smooth, tangy, and suspicious of pancakes.
- **Gingham Gourami:** Always dressed for a picnic.
- **Teapot Puffer:** Short and stout, and whistles when cross.
- **Dandelion Darter:** Blow on it and make a wish.
- **Honeycomb Bream:** Followed upstream by very confused bees.
- **Bluebell Betta:** Rings faintly in the shallows.
- **Quilted Discus:** Somebody's grandmother made this fish.
- **Rosehip Arowana:** Smells like tea and good manners.
- **Thunder Pike:** You count the seconds between the splash and the rumble.
- **Lanternfin:** Leaves a light on for the others.
- **Stained Glass Angelfish:** Best seen on a sunny Sunday.
- **Golden Peach Koi:** The town's good luck, with fins.
- **Moonlit Sturgeon:** Only surfaces when it thinks nobody's looking.
- **Starfall Dragonfish:** Fell out of the sky one night and decided to stay.

### Spring fish

- **Raindrop Minnow:** Hard to spot in a drizzle.
- **Ladybug Chub:** Count the spots for luck.
- **Mossback Loach:** Hasn't moved since last Spring.
- **Robin Dace:** First one back every year.
- **Puddlejump Goby:** Prefers boots.
- **Seedling Shiner:** Water daily.
- **Tulip Tetra:** Comes in every color, all of them cheerful.
- **Butterfly Barb:** Flutters more than it swims.
- **Umbrella Puffer:** Opens up at the first cloud.
- **Bumblebee Loach:** Busy, fuzzy and completely harmless.
- **Eggshell Gourami:** Everyone swims carefully around it.
- **Bloom Bass:** Opens in the morning, closes at dusk.
- **Cherry Blossom Fantail:** Beautiful for about two weeks, and knows it.
- **Wisteria Guppy:** Drapes itself over things.
- **Rainbow Needlefish:** Shows up right after the rain.
- **Peacock Killifish:** Yes, it knows you're looking.
- **Maypole Oarfish:** Children keep dancing around it.
- **Hummingbird Swordfish:** Never still long enough for a portrait.
- **Rosewing Swallowtail:** Lands on lily pads like it owns them.
- **Verdant Paddlefish:** Older than the pond, and greener.
- **Blossomtide Leviathan:** When it rolls over, the whole valley blooms.

### Summer fish

- **Sandcastle Goby:** Rebuilds after every wave.
- **Lemonade Minnow:** Best served cold.
- **Seashell Dace:** Hold it to your ear and hear the pond.
- **Watermelon Sunfish:** Mind the seeds.
- **Popsicle Tetra:** Eat it before it melts. Actually, don't.
- **Beachball Chub:** Floats better than it swims.
- **Pineapple Puffer:** Prickly outside, sweet inside.
- **Cabana Angelfish:** Will not be taking calls today.
- **Coconut Snapper:** Falls out of trees more often than you'd think.
- **Firefly Tetra:** Puts on a show around bedtime.
- **Hibiscus Wrasse:** Wears itself behind one ear.
- **Sunburn Trout:** Was told to wear a hat.
- **Mango Tang:** Ripe when it gives a little.
- **Tiki Triggerfish:** Always up for a party. Always.
- **Lagoon Parrotfish:** Repeats everything you say, slightly wetter.
- **Tidal Marlin:** The pond has no tide. Nobody has told it.
- **Solar Flare Lionfish:** Wear sunglasses.
- **Volcano Grouper:** Grumbles for weeks, then really lets go.
- **Treasure Chest Boxfish:** Nobody has found the key.
- **Summer Storm Sailfish:** The clouds gather when it does.
- **Sunfire Phoenixfish:** Goes out every evening and comes back every dawn.

### Fall fish

- **Maple Leaf Minnow:** Turns red, then drops.
- **Harvest Haddock:** Shows up when the work is done.
- **Chestnut Carp:** Better by an open fire, it's told.
- **Scarecrow Shiner:** Crows avoid the pond now.
- **Cranberry Chub:** A little tart until you know it.
- **Cornhusk Pickerel:** Peel back the layers and it's shy.
- **Candy Corn Tetra:** Half the town loves it. The other half won't discuss it.
- **Plaid Bass:** Owns an axe. Won't say why.
- **Mushroom Puffer:** Pops up overnight.
- **Apple Cider Cichlid:** Warm, spiced and a bit cloudy.
- **Squirreltail Catfish:** Hides things and forgets where.
- **Pumpkin Perch:** Grins at you in the dark.
- **Turkeytail Gurnard:** Keeps a low profile in November.
- **Raven Gar:** Collects shiny hooks.
- **Amber Arapaima:** Something very old is looking out of it.
- **Bonfire Salmon:** Tells the best stories at the pond.
- **Haunted Anglerfish:** The light is friendly. The rest isn't sure.
- **Harvest Moonfish:** Rises round and orange over the reeds.
- **Cornucopia Koi:** There's always room for one more thing in there.
- **Phantom Coelacanth:** Everyone agrees it's extinct, including the coelacanth.
- **Everember Wyrmfish:** The last warm thing before Winter.

### Winter fish

- **Snowflake Minnow:** No two alike.
- **Mitten Chub:** Always comes up as one of a pair. You'll only find the one.
- **Icicle Smelt:** Hangs from things.
- **Pinecone Dace:** Closes up when it's damp, which is always.
- **Cocoa Cod:** Takes marshmallows.
- **Evergreen Perch:** Drops needles all over the boat.
- **Candy Cane Killifish:** Minty at one end.
- **Gingerbread Bream:** Runs as fast as it can.
- **Sweater Bass:** Knitted by someone who loves it.
- **Penguin Puffer:** Waddles. Underwater. Somehow.
- **Mistletoe Tetra:** Careful who you're standing next to.
- **Frostbite Flounder:** Flat, cold and not sorry.
- **Silver Bell Angelfish:** Somewhere, something just got its wings.
- **Nutcracker Triggerfish:** Stands guard until midnight.
- **Hollyberry Fantail:** Pretty, and just a little bit pointy.
- **Glacier Narwhalfish:** Moves an inch a year and won't be hurried.
- **Chandelier Seadragon:** Tinkles when it turns.
- **Blizzard Barracuda:** School is cancelled when this one's about.
- **North Star Swordfish:** Always points the same way.
- **Snow Queen Arowana:** Expects you to bow.
- **Aurora Ray:** The sky goes dark for a moment while it borrows the lights.

### Stone, ores and jewels

- **Stone:** Rocky says this one's called Pamela.
- **Coal:** A diamond with no ambition.
- **Copper Ore:** Smells like old pennies and new plans.
- **Sand:** You'll be finding it in your boots for weeks.
- **Iron Ore:** Heavier than it looks, and it looks heavy.
- **Gold Ore:** Try to act casual.
- **Darksteel Ore:** Swallows the lantern light.
- **Mythreal Ore:** Rumors with a mineral content.
- **Adamantine Ore:** Broke three pickaxes on the way out.
- **Necronium Ore:** Hums a tune nobody taught it.
- **Copper Ingot:** Your first step up in the world.
- **Iron Ingot:** Dependable. A little dull at parties.
- **Gold Ingot:** Too pretty to hit things with. You'll manage.
- **Darksteel Ingot:** Cold on one side, whichever side you touch.
- **Mythreal Ingot:** Light as a feather, stubborn as a goat.
- **Adamantine Ingot:** Already decided what shape it wants to be.
- **Necronium Ingot:** Keep it away from the good curtains.
- **Glass:** Sand that finally pulled itself together.
- **Uncut Diamond:** All it needs is a little encouragement.
- **Diamond:** Coal's successful cousin.
- **Uncut Bloomstone:** A flower that chose geology.
- **Uncut Sunburst Ruby:** Warm to hold, even at night.
- **Uncut Amberleaf:** Autumn, in the rough.
- **Uncut Frost Sapphire:** Never quite thaws.
- **Bloomstone:** Always in season.
- **Sunburst Ruby:** A pocketful of July.
- **Amberleaf:** One perfect leaf that never fell.
- **Frost Sapphire:** Winter's favorite button.

### Seeds, wood and finds

- **Strawberry seeds:** They're on the outside, which feels like bragging.
- **Peach seeds:** Small beginnings for a big name.
- **Pumpkin seeds:** Plant some, toast the rest.
- **Coffee seeds:** They'd rather not get up yet.
- **Thistle seeds:** They'll find you. They always do.
- **Oak Wood:** The start of nearly everything on your farm.
- **Fairy Truffle:** Found by pigs, claimed by fairies.
- **Golden Honeycomb:** The bees would like a word.
- **Royal Acorn:** Wears its little hat with great dignity.
- **Frostcap Mushroom:** The only thing in the woods that enjoys Winter.

### Animals and food

- **Feed:** Smells like breakfast, if you're a cow.
- **Milk:** Fresh from someone with a name.
- **Egg:** Still warm. Say thank you.
- **Cow:** Large, kind, and interested in your hat.
- **Chicken:** Runs the farm. Lets you think otherwise.
- **Cavalier:** Two ears, one heart, no idea how doors work.
- **Scrambled Eggs:** An omelet that lost its nerve.
- **Cooked Fish:** Gill doesn't want to know.
- **Coffee:** Morning, in a cup.
- **Honey:** Worth the running.
- **Mayonnaise:** Nobody admits how much they like it.
- **Cheese:** Milk's leap toward immortality.
- **Yogurt:** Cultured. Will tell you so.

### Keepsakes

- **Bone:** Rattlebones has spares.
- **Serpent Scale:** Shinier than the serpent deserves.
- **Tuft of Fur:** Enough for one more sleeve.
- **Shed Snakeskin:** From one of the calmer ones.
- **Iron Heart:** Still ticking. Needs oil.
- **Ember Scale:** Keeps your pocket warm and slightly singed.
- **Diamond Monocle:** Makes you feel like complaining about soup.
- **Cracked Helm:** Sighs when you put it down.
- **Velvet Cape:** Swishes by itself.
- **Spiked Shell:** Do not sit on it. Marnie sat on it.
- **Cursed Crown:** Heavy is the head, itchy is the brow.

### Money and medals

- **Peachies:** Small, round, and gone by Tuesday.
- **Community Medals:** Bonnie polished it herself. Twice.

### Tools: the kind, then the material

A page puts the two together, so an Iron Pickaxe says: "Asks the rock politely, then stops asking. Iron: sensible, sturdy and slightly smug."

- **Fishing pole:** A stick with a sense of hope.
- **Pickaxe:** Asks the rock politely, then stops asking.
- **Axe:** The trees have heard about you.
- **Watering can:** Rain, by appointment.
- **Sword:** Pointy end goes toward the other fellow.
- **Milk pail:** Hold it steady and compliment the cow.
- **Armor:** Itchy, but so is being bitten.
- **Wooden:** the price is right.
- **Stone:** heavier, meaner and very proud of itself.
- **Copper:** shiny for a week, charming forever.
- **Iron:** sensible, sturdy and slightly smug.
- **Gold:** you'll want people to see you using it.
- **Diamond:** sparkles on the way down.
- **Darksteel:** don't lose it at night.
- **Mythreal:** weighs almost nothing, like a promise.
- **Adamantine:** outlives most warranties.
- **Necronium:** it whispers. Ignore it.
