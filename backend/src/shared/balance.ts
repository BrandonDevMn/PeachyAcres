// Every game number: prices, odds, XP, costs, starting values. The design docs in docs/design/
// refer to these by name (`balance.player.startEnergy`) and never repeat the values, so the two
// can't drift. Change a number here, and only after the user agrees (CLAUDE.md).
//
// Each number is the user's unless its comment says "Claude's pick", which means the user left it
// to Claude ("you pick for now") and it can be revisited.
//
// Shared by the server (which decides everything) and the page (which may show a number, never
// decide with it). Plain data only: no functions, no imports.

// Every energy number but the field's grew ten times with change 173 (the user's, 2026-12-24).
export const balance = {
  /** docs/design/player.md */
  player: {
    /** A new character's energy, and its maximum. */
    startEnergy: 1000,
    /** A new character's health, and its maximum. */
    startHealth: 10,
    /** Character level = ⌊sum of skill levels ÷ this⌋ + 1. */
    skillLevelsPerCharacterLevel: 10,
    /** Max energy added by each character level above 1. */
    energyPerLevel: 100,
    /** Max health added by each character level above 1. The user's (2026-12-23). */
    healthPerLevel: 2,
  },
  /** docs/design/account.md */
  account: {
    /** Farmers one passkey can have. The user's (2026-12-22). */
    maxFarmers: 4,
  },
  /** docs/design/time.md */
  time: {
    /** Days in each of the four months; a year is four months. */
    daysPerMonth: 30,
    /** Days one sleep moves the calendar. */
    daysPerSleep: 1,
  },
  /** docs/design/skills.md */
  skills: {
    /** Success chance in percent before levels; each level adds 1 (level 1 is this + 1). The user's (2026-12-28). */
    baseChance: 39,
    /** The chance never goes above this. */
    maxChance: 100,
    /** SKILL-2: XP for every try the server accepts, success or not, and for each hit taken in armor. The user's (2026-12-25). */
    xpPerTry: 10,
    /** SKILL-2: XP for each crop watered: a tenth, as its energy is. The user's (2026-12-25). */
    xpPerWatering: 1,
    /** Going from level L to L + 1 takes L × this XP. */
    xpPerLevel: 100,
    /** Points a Trusty tool adds to its skill's chance (never a Sword or armor). The user's (2026-12-23). */
    toolBonus: 0,
    /** Points it adds on top of that, for each tier above Trusty. */
    toolBonusPerTier: 5,
    /** The same for a Fishing pole (2026-12-24), a Watering can and a Milk pail (2026-12-25). The user's. */
    gentlerBonusPerTier: 3,
    /**
     * SKILL-16: energy for one use of any tool, by tier: a gathering go, an Attack, an animal milked or gathered from, a
     * dog sent. A Watering can has its own, below. The user's (2026-12-24).
     */
    toolEnergy: { wooden: 60, stone: 60, copper: 60, iron: 50, gold: 50, diamond: 40, darksteel: 40, mythreal: 30, adamantine: 30, necronium: 20 },
    /** FARM-11: energy to plant or water one crop, by the Watering can's tier: a tenth of the other tools'. The user's (2026-12-24). */
    waterEnergy: { wooden: 6, stone: 6, copper: 6, iron: 5, gold: 5, diamond: 4, darksteel: 4, mythreal: 3, adamantine: 3, necronium: 2 },
    /**
     * Uses in a new tool, by tier: 50 more each. A Trusty ("wooden") one never wears out (SKILL-20): its number is only what pages from before that show. The user's, from Claude's suggestion (2026-12-23).
     */
    toolDurability: { wooden: 100, stone: 150, copper: 200, iron: 250, gold: 300, diamond: 350, darksteel: 400, mythreal: 450, adamantine: 500, necronium: 550 },
    /** SKILL-11: a Watering can lasts this many times as long as the others. The user's (2026-12-24). */
    wateringCanLasts: 10,
  },
  /** docs/design/gathering.md */
  gathering: {
    /**
     * GATHER-5, GATHER-10: the pool a hit picks its one find from, at some stages: each find's share, 100 in all. Between two of them it goes
     * evenly from one to the other, and past the last it stays. Claude's picks, approved by the user (2026-12-28); one find a hit, 10% for
     * a new one, older ones fading and Honey's 35 are the user's.
     */
    pools: {
      mining: [
        { stage: 1, shares: { stone: 100 } },
        { stage: 4, shares: { stone: 100 } },
        { stage: 5, shares: { stone: 90, coal: 10 } },
        { stage: 10, shares: { stone: 78, coal: 22 } },
        { stage: 11, shares: { stone: 68, coal: 22, "copper-ore": 10 } },
        { stage: 14, shares: { stone: 60, coal: 22, "copper-ore": 18 } },
        { stage: 15, shares: { stone: 50, coal: 22, sand: 10, "copper-ore": 18 } },
        { stage: 20, shares: { stone: 40, coal: 22, sand: 8, "copper-ore": 30 } },
        { stage: 21, shares: { stone: 36, coal: 22, sand: 6, "copper-ore": 26, "iron-ore": 10 } },
        { stage: 30, shares: { stone: 28, coal: 22, sand: 6, "copper-ore": 14, "iron-ore": 30 } },
        { stage: 31, shares: { stone: 26, coal: 22, sand: 6, "copper-ore": 10, "iron-ore": 26, "gold-ore": 10 } },
        { stage: 40, shares: { stone: 20, coal: 22, sand: 6, "copper-ore": 6, "iron-ore": 14, "gold-ore": 32 } },
        { stage: 41, shares: { stone: 19, coal: 22, sand: 6, "copper-ore": 5, "iron-ore": 10, "gold-ore": 28, "uncut-diamond": 10 } },
        { stage: 50, shares: { stone: 16, coal: 22, sand: 5, "copper-ore": 4, "iron-ore": 6, "gold-ore": 15, "uncut-diamond": 32 } },
        { stage: 51, shares: { stone: 15, coal: 22, sand: 5, "copper-ore": 4, "iron-ore": 5, "gold-ore": 11, "uncut-diamond": 28, "darksteel-ore": 10 } },
        { stage: 60, shares: { stone: 13, coal: 22, sand: 5, "copper-ore": 3, "iron-ore": 4, "gold-ore": 6, "uncut-diamond": 15, "darksteel-ore": 32 } },
        { stage: 61, shares: { stone: 12, coal: 22, sand: 5, "copper-ore": 3, "iron-ore": 4, "gold-ore": 5, "uncut-diamond": 11, "darksteel-ore": 28, "mythreal-ore": 10 } },
        { stage: 70, shares: { stone: 10, coal: 22, sand: 5, "copper-ore": 3, "iron-ore": 3, "gold-ore": 4, "uncut-diamond": 6, "darksteel-ore": 15, "mythreal-ore": 32 } },
        { stage: 71, shares: { stone: 10, coal: 22, sand: 5, "copper-ore": 3, "iron-ore": 3, "gold-ore": 3, "uncut-diamond": 5, "darksteel-ore": 11, "mythreal-ore": 28, "adamantine-ore": 10 } },
        { stage: 80, shares: { stone: 9, coal: 22, sand: 5, "copper-ore": 3, "iron-ore": 3, "gold-ore": 3, "uncut-diamond": 4, "darksteel-ore": 6, "mythreal-ore": 13, "adamantine-ore": 32 } },
        { stage: 81, shares: { stone: 8, coal: 22, sand: 4, "copper-ore": 3, "iron-ore": 3, "gold-ore": 3, "uncut-diamond": 3, "darksteel-ore": 5, "mythreal-ore": 11, "adamantine-ore": 28, "necronium-ore": 10 } },
        { stage: 90, shares: { stone: 7, coal: 22, sand: 4, "copper-ore": 3, "iron-ore": 3, "gold-ore": 3, "uncut-diamond": 3, "darksteel-ore": 3, "mythreal-ore": 6, "adamantine-ore": 14, "necronium-ore": 32 } },
        { stage: 100, shares: { stone: 6, coal: 22, sand: 4, "copper-ore": 2, "iron-ore": 2, "gold-ore": 2, "uncut-diamond": 2, "darksteel-ore": 3, "mythreal-ore": 5, "adamantine-ore": 12, "necronium-ore": 40 } },
      ],
      foraging: [
        { stage: 1, shares: { "oak-wood": 100 } },
        { stage: 10, shares: { "oak-wood": 100 } },
        { stage: 11, shares: { "oak-wood": 90, honey: 10 } },
        { stage: 21, shares: { "oak-wood": 65, honey: 35 } },
      ],
    },
  },
  /** docs/design/fishing.md */
  fishing: {
    /**
     * FISH-3: out of 100 catches (not casts), how many are of each rarity; two decimals at most, 100 in all. The user's (2026-12-24):
     * Common about half, and the top three kept rare.
     */
    rarityOdds: { common: 50.26, uncommon: 35, rare: 13, epic: 1.5, legendary: 0.2, mythic: 0.04 },
  },
  /** docs/design/stages.md. The user's (2026-12-22). */
  stages: {
    /** Goes that find something to clear a stage. */
    catchesPerStage: 10,
    /** Only in the API, for old pages (STAGE-9): it says stage 23 as world 3, stage 3. */
    stagesPerWorld: 10,
    /** Every this many stages take `harderBy` points off that activity's chance, spread a point at a time. The user's (2026-12-23). */
    harderEvery: 3,
    harderBy: 2,
    /** The chance never goes below this. The user's (2026-12-22). */
    lowestChance: 5,
  },
  /** docs/design/town.md */
  shops: {
    /**
     * What each townsperson pays per item, in Peachies. Someone who isn't listed for an item doesn't buy it. What's made sells for half of what its
     * materials sell for, or half its shop price if it can't be made, at least 1 (TOWN-10): the user's rule (2026-12-28), and a test works each out.
     */
    buys: {
      // By rarity, the same in every set (FISH-6): the user's, doubled to go with smaller pole bonuses (2026-12-24).
      gill: {
        // Common
        trout: 10, "puddle-perch": 10, "mudpie-minnow": 10, "pebble-dace": 10, "acorn-chub": 10,
        "button-bluegill": 10, "raindrop-minnow": 10, "ladybug-chub": 10, "mossback-loach": 10, "robin-dace": 10,
        "puddlejump-goby": 10, "seedling-shiner": 10, "sandcastle-goby": 10, "lemonade-minnow": 10, "seashell-dace": 10,
        "watermelon-sunfish": 10, "popsicle-tetra": 10, "beachball-chub": 10, "maple-leaf-minnow": 10, "harvest-haddock": 10,
        "chestnut-carp": 10, "scarecrow-shiner": 10, "cranberry-chub": 10, "cornhusk-pickerel": 10, "snowflake-minnow": 10,
        "mitten-chub": 10, "icicle-smelt": 10, "pinecone-dace": 10, "cocoa-cod": 10, "evergreen-perch": 10,
        // Uncommon
        "clover-carp": 30, "buttermilk-catfish": 30, "gingham-gourami": 30, "teapot-puffer": 30, "dandelion-darter": 30,
        "tulip-tetra": 30, "butterfly-barb": 30, "umbrella-puffer": 30, "bumblebee-loach": 30, "eggshell-gourami": 30,
        "pineapple-puffer": 30, "cabana-angelfish": 30, "coconut-snapper": 30, "firefly-tetra": 30, "hibiscus-wrasse": 30,
        "candy-corn-tetra": 30, "plaid-bass": 30, "mushroom-puffer": 30, "apple-cider-cichlid": 30, "squirreltail-catfish": 30,
        "candy-cane-killifish": 30, "gingerbread-bream": 30, "sweater-bass": 30, "penguin-puffer": 30, "mistletoe-tetra": 30,
        // Rare
        "honeycomb-bream": 80, "bluebell-betta": 80, "quilted-discus": 80, "rosehip-arowana": 80, "bloom-bass": 80,
        "cherry-blossom-fantail": 80, "wisteria-guppy": 80, "rainbow-needlefish": 80, "sunburn-trout": 80, "mango-tang": 80,
        "tiki-triggerfish": 80, "lagoon-parrotfish": 80, "pumpkin-perch": 80, "turkeytail-gurnard": 80, "raven-gar": 80,
        "amber-arapaima": 80, "frostbite-flounder": 80, "silver-bell-angelfish": 80, "nutcracker-triggerfish": 80, "hollyberry-fantail": 80,
        // Epic
        "thunder-pike": 200, lanternfin: 200, "stained-glass-angelfish": 200, "peacock-killifish": 200, "maypole-oarfish": 200,
        "hummingbird-swordfish": 200, "tidal-marlin": 200, "solar-flare-lionfish": 200, "volcano-grouper": 200, "bonfire-salmon": 200,
        "haunted-anglerfish": 200, "harvest-moonfish": 200, "glacier-narwhalfish": 200, "chandelier-seadragon": 200, "blizzard-barracuda": 200,
        // Legendary
        "golden-peach-koi": 1000, "moonlit-sturgeon": 1000, "rosewing-swallowtail": 1000, "verdant-paddlefish": 1000, "treasure-chest-boxfish": 1000,
        "summer-storm-sailfish": 1000, "cornucopia-koi": 1000, "phantom-coelacanth": 1000, "north-star-swordfish": 1000, "snow-queen-arowana": 1000,
        // Mythic
        "starfall-dragonfish": 5000, "blossomtide-leviathan": 5000, "sunfire-phoenixfish": 5000, "everember-wyrmfish": 5000, "aurora-ray": 5000,
        // TOWN-10.
        "stone-fishing-pole": 5, "copper-fishing-pole": 10, "iron-fishing-pole": 11, "gold-fishing-pole": 19, "diamond-fishing-pole": 16, "darksteel-fishing-pole": 25, "mythreal-fishing-pole": 31, "adamantine-fishing-pole": 44, "necronium-fishing-pole": 56,
        "cooked-fish": 7,
      },
      // The ores and Diamonds are the
      // user's, from Claude's suggestions (2026-12-23); halved from Diamond on when they got commoner (2026-12-24).
      rocky: { stone: 2, coal: 5, "copper-ore": 8, "iron-ore": 10, "gold-ore": 25, "uncut-diamond": 25, "darksteel-ore": 38, "mythreal-ore": 50, "adamantine-ore": 75, "necronium-ore": 100, "uncut-bloomstone": 50, "uncut-sunburst-ruby": 50, "uncut-amberleaf": 50, "uncut-frost-sapphire": 50,
        // TOWN-10. A cut jewel is half of an uncut one. Sand is Claude's pick, approved by the user.
        "stone-pickaxe": 5, "copper-pickaxe": 21, "iron-pickaxe": 24, "gold-pickaxe": 47, "diamond-pickaxe": 39, "darksteel-pickaxe": 66, "mythreal-pickaxe": 84, "adamantine-pickaxe": 122, "necronium-pickaxe": 159,
        "copper-ingot": 6, "iron-ingot": 7, "gold-ingot": 15, "darksteel-ingot": 21, "mythreal-ingot": 27, "adamantine-ingot": 40, "necronium-ingot": 52,
        sand: 2, glass: 3, diamond: 12, bloomstone: 25, "sunburst-ruby": 25, amberleaf: 25, "frost-sapphire": 25,
      },
      // 80 each, to make up for watering's energy: the user's, from Claude's suggestion (2026-12-24).
      petunia: {
        strawberry: 15, peach: 15, pumpkin: 15, "coffee-beans": 15, thistle: 15,
        // TOWN-10.
        "stone-watering-can": 5, "copper-watering-can": 27, "iron-watering-can": 31, "gold-watering-can": 61, "diamond-watering-can": 51, "darksteel-watering-can": 87, "mythreal-watering-can": 111, "adamantine-watering-can": 161, "necronium-watering-can": 211,
        "strawberry-seeds": 5, "peach-seeds": 5, "pumpkin-seeds": 5, "coffee-seeds": 5, "thistle-seeds": 5, coffee: 10,
      },
      walter: {
        "oak-wood": 2, "fairy-truffle": 50, "golden-honeycomb": 50, "royal-acorn": 50, "frostcap-mushroom": 50,
        // TOWN-10. Honey is Claude's pick, approved by the user.
        "stone-axe": 5, "copper-axe": 21, "iron-axe": 24, "gold-axe": 47, "diamond-axe": 39, "darksteel-axe": 66, "mythreal-axe": 84, "adamantine-axe": 122, "necronium-axe": 159,
        honey: 10,
      },
      marnie: {
        bone: 15, "serpent-scale": 15, "tuft-of-fur": 15,
        // The mine bosses' items: the user's, from Claude's suggestions (2026-12-23).
        "shed-snakeskin": 100, "iron-heart": 200, "ember-scale": 300, "diamond-monocle": 400, "cracked-helm": 500, "velvet-cape": 600, "spiked-shell": 700, "cursed-crown": 800,
        // TOWN-10.
        "stone-sword": 3, "copper-sword": 14, "iron-sword": 16, "gold-sword": 31, "diamond-sword": 26, "darksteel-sword": 44, "mythreal-sword": 56, "adamantine-sword": 81, "necronium-sword": 106,
        "stone-armor": 6, "copper-armor": 39, "iron-armor": 45, "gold-armor": 90, "diamond-armor": 75, "darksteel-armor": 129, "mythreal-armor": 165, "adamantine-armor": 240, "necronium-armor": 315,
      },
      // Mayonnaise and Cheese pay about 1.5 times what goes in them: the user's, from Claude's suggestions (Cheese 2026-12-25).
      daisy: {
        milk: 20, egg: 10, mayonnaise: 45, cheese: 55,
        // TOWN-10.
        "stone-milk-pail": 3, "copper-milk-pail": 8, "iron-milk-pail": 9, "gold-milk-pail": 17, "diamond-milk-pail": 14, "darksteel-milk-pail": 23, "mythreal-milk-pail": 29, "adamantine-milk-pail": 42, "necronium-milk-pail": 54,
        "scrambled-eggs": 7, yogurt: 15,
      },
      // TOWN-10: half of clothesPrice.
      taylor: {
        "straw-hat": 125, "rain-hat": 125, "wizard-hat": 125, "aviator-cap": 125, "captains-cap": 125, goggles: 125,
        "jack-o-lantern": 125, "plaid-shirt": 125, "plain-shirt": 125, raincoat: 125, "tweed-waistcoat": 125, "garden-apron": 125,
        "work-vest": 125, "explorers-vest": 125, "wizards-coat": 125, "farm-vest": 125, "dealers-waistcoat": 125, "embroidered-vest": 125,
        cardigan: 125, "captains-waistcoat": 125, "button-up-bloom-jacket": 125, overalls: 125, jeans: 125, "patched-trousers": 125,
        "cargo-trousers": 125, "riding-trousers": 125, "slim-trousers": 125, "smart-trousers": 125, "pleated-skirt": 125, "long-skirt": 125,
        boots: 125, sneakers: 125, "rubber-boots": 125, "lace-ups": 125, clogs: 125, "buckled-boots": 125,
        "curly-shoes": 125, "riding-boots": 125, "buckled-shoes": 125, "berry-step-loafers": 125, "round-glasses": 125, "honeycomb-frames": 125,
        scarf: 125,
      },
      // TOWN-10. The runes can't be made or bought, so they're Claude's picks, approved by the user: 50, 100 and 200 by tier.
      brewce: {
        "glass-bottle": 3, paper: 1, "health-potion": 11, "firebolt-scroll": 3,
        "efficiency-1": 50, "efficiency-2": 100, "efficiency-3": 200,
        "luck-1": 50, "luck-2": 100, "luck-3": 200,
        "unbreaking-1": 50, "unbreaking-2": 100, "unbreaking-3": 200,
        "wisdom-1": 50, "wisdom-2": 100, "wisdom-3": 200,
        "fortune-1": 50, "fortune-2": 100, "fortune-3": 200,
        "earth-1": 50, "earth-2": 100, "earth-3": 200,
        "fire-1": 50, "fire-2": 100, "fire-3": 200,
        "wind-1": 50, "wind-2": 100, "wind-3": 200,
        "water-1": 50, "water-2": 100, "water-3": 200,
      },
    },
    /**
     * The tools a shop has: the free Trusty one and an Iron one, the shortcut past Stone and Copper. Every other
     * tier is only made. The user's, the prices from Claude's suggestion (2026-12-23). Fishing pole, Pickaxe, Axe, Watering can.
     */
    toolPrices: { wooden: 0, iron: 1000 },
    /** The same for a Sword or Milk pail. */
    smallToolPrices: { wooden: 0, iron: 500 },
    /** Iron Armor at Marnie's. The user's (2026-12-28). */
    armorPrice: { iron: 1000 },
    /** Any piece of clothing at Taylor's: the user's, from Claude's suggestion (2026-12-26). */
    clothesPrice: 250,
    /** A seed at Petunia's. */
    seedPrice: 10,
    /** Feed at Daisy's. */
    feedPrice: 1,
    /** The most of one thing bought in one go. */
    maxPurchase: 99,
  },
  /** docs/design/animals.md and docs/design/dogs.md */
  animals: {
    /** What the first of each costs in Oak Wood, Stone and Peachies, each; every next one of its kind doubles all three. */
    firstBarnCost: 150,
    firstCoopCost: 100,
    firstKennelCost: 50,
    /** Animals in each barn (stalls), coop (nest boxes) and kennel. */
    perBuilding: 4,
    /** Peachies at Daisy Grazer's. */
    cowPrice: 250,
    chickenPrice: 100,
    cavalierPrice: 200,
    /** Filling a trough: feed used and energy spent. */
    troughFeed: 1,
    fillEnergy: 10,
  },
  /** docs/design/crafting.md. The user's, from Claude's suggestions (2026-12-22). */
  crafting: {
    /** What Walter asks for a workbench. */
    workbenchCost: { "oak-wood": 25, stone: 25, gold: 25 },
    /** Energy for every craft. */
    energy: 100,
    /** What each recipe takes, by what it makes, in the workbench's order. */
    recipes: {
      // CRAFT-8: ingredients for alchemy and magic. The user's (2026-12-24).
      "glass-bottle": { glass: 1 },
      paper: { "oak-wood": 1 },
      "stone-fishing-pole": { "oak-wood": 4, stone: 1 },
      "stone-pickaxe": { "oak-wood": 2, stone: 3 },
      "stone-axe": { "oak-wood": 2, stone: 3 },
      "stone-watering-can": { "oak-wood": 1, stone: 4 },
      "stone-sword": { "oak-wood": 1, stone: 2 },
      "stone-milk-pail": { "oak-wood": 2, stone: 1 },
      // The Stone recipes with ingots, or Diamonds, for the stone (CRAFT-3).
      "copper-fishing-pole": { "oak-wood": 4, "copper-ingot": 1 },
      "copper-pickaxe": { "oak-wood": 2, "copper-ingot": 3 },
      "copper-axe": { "oak-wood": 2, "copper-ingot": 3 },
      "copper-watering-can": { "oak-wood": 1, "copper-ingot": 4 },
      "copper-sword": { "oak-wood": 1, "copper-ingot": 2 },
      "copper-milk-pail": { "oak-wood": 2, "copper-ingot": 1 },
      "iron-fishing-pole": { "oak-wood": 4, "iron-ingot": 1 },
      "iron-pickaxe": { "oak-wood": 2, "iron-ingot": 3 },
      "iron-axe": { "oak-wood": 2, "iron-ingot": 3 },
      "iron-watering-can": { "oak-wood": 1, "iron-ingot": 4 },
      "iron-sword": { "oak-wood": 1, "iron-ingot": 2 },
      "iron-milk-pail": { "oak-wood": 2, "iron-ingot": 1 },
      "gold-fishing-pole": { "oak-wood": 4, "gold-ingot": 1 },
      "gold-pickaxe": { "oak-wood": 2, "gold-ingot": 3 },
      "gold-axe": { "oak-wood": 2, "gold-ingot": 3 },
      "gold-watering-can": { "oak-wood": 1, "gold-ingot": 4 },
      "gold-sword": { "oak-wood": 1, "gold-ingot": 2 },
      "gold-milk-pail": { "oak-wood": 2, "gold-ingot": 1 },
      // Cutting one (CRAFT-7): the user's (2026-12-23).
      diamond: { "uncut-diamond": 1 },
      "diamond-fishing-pole": { "oak-wood": 4, diamond: 1 },
      "diamond-pickaxe": { "oak-wood": 2, diamond: 3 },
      "diamond-axe": { "oak-wood": 2, diamond: 3 },
      "diamond-watering-can": { "oak-wood": 1, diamond: 4 },
      "diamond-sword": { "oak-wood": 1, diamond: 2 },
      "diamond-milk-pail": { "oak-wood": 2, diamond: 1 },
      "darksteel-fishing-pole": { "oak-wood": 4, "darksteel-ingot": 1 },
      "darksteel-pickaxe": { "oak-wood": 2, "darksteel-ingot": 3 },
      "darksteel-axe": { "oak-wood": 2, "darksteel-ingot": 3 },
      "darksteel-watering-can": { "oak-wood": 1, "darksteel-ingot": 4 },
      "darksteel-sword": { "oak-wood": 1, "darksteel-ingot": 2 },
      "darksteel-milk-pail": { "oak-wood": 2, "darksteel-ingot": 1 },
      "mythreal-fishing-pole": { "oak-wood": 4, "mythreal-ingot": 1 },
      "mythreal-pickaxe": { "oak-wood": 2, "mythreal-ingot": 3 },
      "mythreal-axe": { "oak-wood": 2, "mythreal-ingot": 3 },
      "mythreal-watering-can": { "oak-wood": 1, "mythreal-ingot": 4 },
      "mythreal-sword": { "oak-wood": 1, "mythreal-ingot": 2 },
      "mythreal-milk-pail": { "oak-wood": 2, "mythreal-ingot": 1 },
      "adamantine-fishing-pole": { "oak-wood": 4, "adamantine-ingot": 1 },
      "adamantine-pickaxe": { "oak-wood": 2, "adamantine-ingot": 3 },
      "adamantine-axe": { "oak-wood": 2, "adamantine-ingot": 3 },
      "adamantine-watering-can": { "oak-wood": 1, "adamantine-ingot": 4 },
      "adamantine-sword": { "oak-wood": 1, "adamantine-ingot": 2 },
      "adamantine-milk-pail": { "oak-wood": 2, "adamantine-ingot": 1 },
      "necronium-fishing-pole": { "oak-wood": 4, "necronium-ingot": 1 },
      "necronium-pickaxe": { "oak-wood": 2, "necronium-ingot": 3 },
      "necronium-axe": { "oak-wood": 2, "necronium-ingot": 3 },
      "necronium-watering-can": { "oak-wood": 1, "necronium-ingot": 4 },
      "necronium-sword": { "oak-wood": 1, "necronium-ingot": 2 },
      "necronium-milk-pail": { "oak-wood": 2, "necronium-ingot": 1 },
      // Armor takes only its material (the user, 2026-12-23).
      "stone-armor": { stone: 6 },
      "copper-armor": { "copper-ingot": 6 },
      "iron-armor": { "iron-ingot": 6 },
      "gold-armor": { "gold-ingot": 6 },
      "diamond-armor": { diamond: 6 },
      "darksteel-armor": { "darksteel-ingot": 6 },
      "mythreal-armor": { "mythreal-ingot": 6 },
      "adamantine-armor": { "adamantine-ingot": 6 },
      "necronium-armor": { "necronium-ingot": 6 },
    },
  },
  /** docs/design/kitchen.md. The user's (2026-12-22). */
  kitchen: {
    /** What Walter asks for a kitchen. */
    cost: { "oak-wood": 50, stone: 50, gold: 50 },
    /** Energy for every dish. */
    energy: 10,
    /** What each dish takes, by what it makes. */
    recipes: {
      "scrambled-eggs": { coal: 1, egg: 1 },
      // COOK-2: any Common fish stands in for the Trout.
      "cooked-fish": { coal: 1, trout: 1 },
      coffee: { coal: 1, "coffee-beans": 1 },
    },
  },
  /** docs/design/kitchen.md: what eating one gives, never past the maximum. The user's (health 2026-12-22, energy doubled 2026-12-23). */
  food: {
    "scrambled-eggs": { health: 3, energy: 100 },
    // The same as Scrambled Eggs for now.
    "cooked-fish": { health: 3, energy: 100 },
    // Was 500 until plants bore more than one crop (the user, 2026-12-25).
    coffee: { health: 0, energy: 100 },
    milk: { health: 1, energy: 60 },
    yogurt: { health: 5, energy: 400 },
    // Claude's suggestion, approved by the user (2026-12-23).
    cheese: { health: 8, energy: 450 },
    // ALCH-4. The user's (2026-12-24).
    "health-potion": { health: 10, energy: 0 },
  },
  /** docs/design/smelters.md. The user's (2026-12-22). */
  smelting: {
    /** The first smelter's cost in Stone and in Peachies; each one after doubles both. */
    firstCost: 50,
    /** What loading one takes, by what it makes, in the order the pop-up asks. */
    recipes: {
      "copper-ingot": { "copper-ore": 1, coal: 1 },
      "iron-ingot": { "iron-ore": 1, coal: 1 },
      "gold-ingot": { "gold-ore": 1, coal: 1 },
      "darksteel-ingot": { "darksteel-ore": 1, coal: 1 },
      "mythreal-ingot": { "mythreal-ore": 1, coal: 1 },
      "adamantine-ingot": { "adamantine-ore": 1, coal: 1 },
      "necronium-ingot": { "necronium-ore": 1, coal: 1 },
      // The user's (2026-12-23), knowing an aquarium is 5 loads.
      glass: { sand: 1, coal: 1 },
      coal: { "oak-wood": 2 },
    },
    /** Energy to load one, and to take out what it made. */
    loadEnergy: 10,
    takeEnergy: 10,
  },
  /** docs/design/creameries.md. The recipes are the user's, the rest too from Claude's suggestions (2026-12-22). */
  creamery: {
    /** The first creamery's cost in Oak Wood, Stone and Peachies, each; each one after doubles all three. */
    firstCost: 50,
    /** What loading one takes, by what it makes, in the order the pop-up asks. */
    recipes: {
      mayonnaise: { milk: 1, egg: 1 },
      cheese: { milk: 1, thistle: 1 },
      yogurt: { milk: 1, honey: 1 },
    },
    /** Energy to load one, and to take out what it made: the same as a smelter. */
    loadEnergy: 10,
    takeEnergy: 10,
  },
  /** docs/design/alchemy.md. The user's (2026-12-24), the energy from Claude's suggestion. */
  alchemy: {
    /** The first stand's cost; each one after doubles all three. */
    firstCost: { glass: 5, stone: 25, gold: 250 },
    /** What a brew takes, by what it makes. Any Common fish stands in for the Trout (ALCH-3). */
    recipes: {
      "health-potion": { coal: 1, "glass-bottle": 1, trout: 1 },
    },
    /** Energy to load one, and to take out what it made: the same as a smelter. */
    loadEnergy: 10,
    takeEnergy: 10,
  },
  /** docs/design/magic.md. The user's (2026-12-24). */
  magic: {
    /** What the wizard asks for a magic table. */
    cost: { "oak-wood": 25, paper: 5, gold: 500 },
    /** Energy for every scroll and every enchantment. */
    energy: 100,
    /** What each scroll takes, by what it makes. */
    recipes: {
      "firebolt-scroll": { paper: 1, coal: 1 },
    },
    /**
     * MAGIC-4, MAGIC-10: what each rune does; what one leaves out it doesn't change. `energyOff`: percent less energy a use; `luck`: points
     * on the tool's chance, or a Sword's to hit; `wearOff`: percent less wear a use; `xpTimes`: times the XP; `fortune`: points moved from the main
     * find to the others in the pool; `rareTimes`: times as likely, for each rarity from Rare up; `damage`: added to a Sword's, all of it then that element;
     * `block`: more of that element that armor blocks. The user's (2026-12-25), mostly chosen from Claude's suggestions.
     */
    runes: {
      "efficiency-1": { energyOff: 25 },
      "efficiency-2": { energyOff: 35 },
      "efficiency-3": { energyOff: 50 },
      "luck-1": { luck: 5 },
      "luck-2": { luck: 10 },
      "luck-3": { luck: 15 },
      "unbreaking-1": { wearOff: 25 },
      "unbreaking-2": { wearOff: 50 },
      "unbreaking-3": { wearOff: 75 },
      "wisdom-1": { xpTimes: 2 },
      "wisdom-2": { xpTimes: 3 },
      "wisdom-3": { xpTimes: 4 },
      "fortune-1": { fortune: 5, rareTimes: 1.25 },
      "fortune-2": { fortune: 10, rareTimes: 1.5 },
      "fortune-3": { fortune: 15, rareTimes: 2 },
      "earth-1": { element: "earth", damage: 1, block: 2 },
      "earth-2": { element: "earth", damage: 2, block: 4 },
      "earth-3": { element: "earth", damage: 3, block: 6 },
      "fire-1": { element: "fire", damage: 1, block: 2 },
      "fire-2": { element: "fire", damage: 2, block: 4 },
      "fire-3": { element: "fire", damage: 3, block: 6 },
      "wind-1": { element: "wind", damage: 1, block: 2 },
      "wind-2": { element: "wind", damage: 2, block: 4 },
      "wind-3": { element: "wind", damage: 3, block: 6 },
      "water-1": { element: "water", damage: 1, block: 2 },
      "water-2": { element: "water", damage: 2, block: 4 },
      "water-3": { element: "water", damage: 3, block: 6 },
    },
    /** MAGIC-9: each season's element. The user's (2026-12-25). */
    elements: { earth: "sprong", fire: "soomer", wind: "fumble", water: "winturr" },
    /** MAGIC-4: the least a use of an enchanted tool costs. Claude's pick, approved by the user. */
    leastEnergy: 1,
  },
  /** docs/design/aquarium.md. The user's (2026-12-23). */
  aquarium: {
    /** What Walter asks for one. */
    cost: { "oak-wood": 5, glass: 5, gold: 500 },
    /** The most fish in it. */
    capacity: 10,
  },
  /** docs/design/bonfire.md. The user's (2026-12-23). */
  bonfire: {
    /** What Walter asks for one. */
    cost: { "oak-wood": 25, gold: 25 },
  },
  /** docs/design/casino.md */
  casino: {
    /** Each Slots or Blackjack play (a spin or a Blackjack hand) costs these Peachies and energy, taken when it starts. */
    playGold: 2,
    playEnergy: 50,
    /** A win pays back this many Peachies. */
    winGold: 3,
    /** Slots: a d100 of this or more wins. */
    slotsWinFrom: 51,
    /** Blackjack: the dealer draws until this or more. */
    dealerStandsOn: 17,
    /** Only for the old solitaire endpoints (docs/tech/backend.md, Gotchas): what a game cost, and paid. They go together. */
    solitaireEnergy: 50,
    solitaireWinGold: 10,
  },
  /** docs/ux/solitaire.md. */
  solitaire: {
    /** What every win pays, in Peachies. The user's (2026-12-24). */
    winGold: 5,
  },
  /** docs/design/hay-there.md. The energy and the Peachies are the user's (2026-12-22); the rest is Claude's
   *  pick, made harder twice at the user's request the same day. */
  hayThere: {
    /** What a run costs, taken when it starts. */
    energy: 10,
    /** Every this many bales pays 1 Peachy, with no cap. */
    balesPerGold: 10,
    /** Every this many bales it gets harder, this many times at most. */
    harderEvery: 10,
    hardestAfter: 8,
    /** Points a second at the start, and what each time adds. */
    speed: 165,
    speedStep: 7,
    /** The gap's height in points at the start, and what each time takes off. */
    gap: 112,
    gapStep: 1,
    /** Points from one tower to the next. */
    apart: 172,
  },
  /** docs/design/mini-games.md. */
  miniGames: {
    /** A round of each. The user's (2026-12-26). */
    rounds: { fish: 5, finds: 5, logs: 5 },
    /** What a round scores (MINI-16). Claude's picks (2026-12-28). */
    score: { fish: 100, find: 100, hive: 50, swing: 20, chop: 10, second: 5 },
    /** The rest are Claude's picks (2026-12-26), for "easygoing": most players get about 9 in 10. */
    dig: { side: 6, swings: 15 },
    chop: {
      /** Chops a log takes, and seconds for the whole round. */
      chopsPerLog: 4,
      seconds: 20,
      /** Out of 100, how many pieces of the tree have a branch. */
      branches: 45,
      /** Seconds a beehive takes to fall. */
      hiveSeconds: 2.6,
      /** Beehives in a round, each over a log of its own. */
      hives: 2,
    },
    tug: {
      /** Of the way in: where a fight starts, what reeling brings a second, and what the fish takes back a second. */
      start: 0.2,
      reel: 0.27,
      slip: 0.07,
      /** The line's strain a second: reeling, reeling against a pull, and let go. Full is 1. */
      strain: 0.1,
      strainPulled: 0.8,
      ease: 1.2,
      /** The red starts here, and the line holds this many seconds in it. */
      red: 0.75,
      redSeconds: 1.4,
      /** Seconds a pull lasts, and between two, at least and at most. */
      pull: [0.7, 1.3],
      calm: [1, 1.9],
      /** A fish not landed by now gets away. */
      seconds: 20,
    },
    /** With Reduce motion, Tug of War and Chop Chop run at this speed (MINI-13). */
    calmSpeed: 0.7,
  },
  /** docs/ux/todos.md. The user's (2026-12-23). */
  todos: {
    /** With less energy than this, the only thing to do is sleep: a Trusty tool's use (SKILL-16). The user's (2026-12-24). */
    sleepBelow: 60,
  },
  /** docs/ux/misc.md. All the user's (2026-12-22). */
  misc: {
    /** The dice, by their sides. */
    dice: [2, 4, 6, 8, 10, 12, 20, 100],
    /** How many of the last rolls show. The user's (2026-12-24). */
    rollsShown: 5,
    /** Where the Life Counter starts and resets to. */
    lifeStart: 20,
    /** The buttons for big changes. The user's (2026-12-24). */
    lifeSteps: [-20, -10, 10, 20],
    /** What a table asks first, by how many play. The user's (2026-12-24). */
    tableLifeStart: { 2: 20, 4: 40 },
    /** What a table can start at. The user's (2026-12-24). */
    tableLifeChoices: [10, 20, 30, 40],
  },
  /** docs/design/community.md */
  community: {
    /** The first loop's goal for each item. */
    firstGoal: 20,
    /** Each new loop asks this many times more, rounded up (20, 30, 45, 68 …). */
    loopGrowth: 1.5,
    /** The most one gift can be. */
    maxGift: 9999,
  },
  /** docs/design/news-board.md. All the user's. */
  jobs: {
    /** Jobs on the board once it's filled each game day. */
    onBoard: 3,
    /** How many of the item each job asks for. */
    quantity: 10,
    /** Percent a job pays on top of what a shop pays for the same items. The user's (2026-12-23). */
    bonusPercent: 10,
    /** Game days a job stays up, counting the day it appears. */
    lastsDays: 7,
    /** The most hearts with each townsperson. */
    maxHearts: 10,
    /** Energy to deliver one. The user's, for now (2026-12-23). */
    energy: 10,
    /** What each job adds. The user's (2026-12-23). */
    heartsPerJob: 0.25,
  },
  /** docs/design/guilds.md */
  guilds: {
    /** Peachies to create one; joining is free. */
    createPrice: 1000,
    /** The most members one guild can have. Claude's pick (2026-12-21). */
    maxMembers: 50,
    /** The most of one thing moved in or out of the chest in one go. Claude's pick (2026-12-21). */
    maxMove: 9999,
  },
  /** docs/design/farming.md */
  farming: {
    /** FARM-7: watered days before a seed has sprouted. The user's (2026-12-25). */
    daysToSprout: 3,
    /** FARM-12: the last day of a season a seed can go in: later ones could never bear. The user's (2026-12-25). */
    lastPlantingDay: 26,
    /** Peachies for Plot 2; each plot after costs double the one before. Plot 1 is free. */
    secondPlotPrice: 250,
  },
  /** docs/design/combat.md */
  combat: {
    /** COMBAT-13: the chance to hit before skill, attack bonus and defense, and its limits. The user's (2026-12-23). */
    baseHit: 50,
    lowestHit: 1,
    highestHit: 99,
    /** COMBAT-14: the least a hit does, whatever the armor. */
    leastDamage: 1,
    /** COMBAT-15: each side rolls a d(this) for who goes first. */
    initiativeDie: 20,
    /** A Sword's damage die, any tier. */
    swordDie: 6,
    /** Added to the Sword's chance to hit, in points: 5 a tier, as the other tools add to theirs. The user's (2026-12-23). */
    attackBonus: { wooden: 0, stone: 5, copper: 10, iron: 15, gold: 20, diamond: 25, darksteel: 30, mythreal: 35, adamantine: 40, necronium: 45 },
    /** Added to its damage. The user's (2026-12-23). */
    damageBonus: { wooden: 0, stone: 1, copper: 2, iron: 3, gold: 4, diamond: 5, darksteel: 6, mythreal: 7, adamantine: 8, necronium: 9 },
    /** COMBAT-16: what armor takes off every hit. */
    armor: { stone: 2, copper: 3, iron: 4, gold: 5, diamond: 6, darksteel: 7, mythreal: 8, adamantine: 9, necronium: 10 },
    /**
     * COMBAT-17: the monsters. Each stat is 1 for every this many levels; armor is a plain number.
     * The user's, from Claude's suggestions (2026-12-23); all three the same for now.
     */
    monsters: {
      rattlebones: { offenseEvery: 2, defenseEvery: 2, initiativeEvery: 2, damageEvery: 10, armor: 0 },
      "pond-serpent": { offenseEvery: 2, defenseEvery: 2, initiativeEvery: 2, damageEvery: 10, armor: 0 },
      sasquatch: { offenseEvery: 2, defenseEvery: 2, initiativeEvery: 2, damageEvery: 10, armor: 0 },
    },
    /** COMBAT-18: their moves work like weapons. A recharge die of 0 means it's always ready; else a 1 on it. */
    moves: {
      "bone-bonk": { damageDie: 4, damageBonus: 0, attackBonus: 0, rechargeDie: 0 },
      "rib-rattler": { damageDie: 8, damageBonus: 0, attackBonus: 0, rechargeDie: 6 },
      "tail-slap": { damageDie: 4, damageBonus: 0, attackBonus: 0, rechargeDie: 0 },
      "tidal-chomp": { damageDie: 8, damageBonus: 0, attackBonus: 0, rechargeDie: 6 },
      "big-swat": { damageDie: 4, damageBonus: 0, attackBonus: 0, rechargeDie: 0 },
      "mega-hug": { damageDie: 8, damageBonus: 0, attackBonus: 0, rechargeDie: 6 },
      // The mine's bosses (BOSS-5): the same two dice as the monsters', and each boss's own damage bonus on top.
      "snake-snap": { damageDie: 4, damageBonus: 0, attackBonus: 0, rechargeDie: 0 },
      "stony-stare": { damageDie: 8, damageBonus: 0, attackBonus: 0, rechargeDie: 6 },
      "creaky-clobber": { damageDie: 4, damageBonus: 0, attackBonus: 0, rechargeDie: 0 },
      "door-slam": { damageDie: 8, damageBonus: 0, attackBonus: 0, rechargeDie: 6 },
      "belly-bump": { damageDie: 4, damageBonus: 0, attackBonus: 0, rechargeDie: 0 },
      "hot-breath": { damageDie: 8, damageBonus: 0, attackBonus: 0, rechargeDie: 6 },
      "club-bonk": { damageDie: 4, damageBonus: 0, attackBonus: 0, rechargeDie: 0 },
      "evil-eye": { damageDie: 8, damageBonus: 0, attackBonus: 0, rechargeDie: 6 },
      "gloomy-slash": { damageDie: 4, damageBonus: 0, attackBonus: 0, rechargeDie: 0 },
      "knight-night": { damageDie: 8, damageBonus: 0, attackBonus: 0, rechargeDie: 6 },
      "fork-poke": { damageDie: 4, damageBonus: 0, attackBonus: 0, rechargeDie: 0 },
      "midnight-snack": { damageDie: 8, damageBonus: 0, attackBonus: 0, rechargeDie: 6 },
      "mane-event": { damageDie: 4, damageBonus: 0, attackBonus: 0, rechargeDie: 0 },
      "sting-operation": { damageDie: 8, damageBonus: 0, attackBonus: 0, rechargeDie: 6 },
      "staff-whack": { damageDie: 4, damageBonus: 0, attackBonus: 0, rechargeDie: 0 },
      "grave-mistake": { damageDie: 8, damageBonus: 0, attackBonus: 0, rechargeDie: 6 },
    },
    /** COMBAT-20: what a type of damage does to a monster weak to it, times; and who is weak to what: nobody yet. The user's (2026-12-24). */
    weakTimes: 2,
    weakTo: {} as Partial<Record<string, readonly string[]>>,
    /** COMBAT-21: the element of each monster's attacks: none has one yet. */
    attacksWith: {} as Partial<Record<string, "earth" | "fire" | "wind" | "water">>,
    /** After losing: your health and energy. */
    lostHealth: 1,
    lostEnergy: 0,
  },
  /** docs/design/delving.md. The user's, from Claude's suggestion (2026-12-23). */
  delving: {
    /** A monster's health: this, and healthPerLevel for each level: 6 at 01. */
    healthBase: 5,
    healthPerLevel: 1,
    /** Energy to start a fight, on top of each Attack's. The user's, for now (2026-12-23). */
    startEnergy: 10,
    /** Every one of these levels holds a stronger monster, with strongTimes the health. */
    strongEvery: 5,
    strongTimes: 2,
  },
  /**
   * docs/design/mine-bosses.md: the stage of the mine each guards, and its stats, which never grow. The stages are the user's; the
   * stats are Claude's picks, approved by the user (2026-12-23), for 6 wins in 10 at the level a player likely has by then, in a Sword
   * and armor of the best metal, or Diamond, to be had.
   */
  bosses: {
    "hissy-fitz": { stage: 10, health: 21, offense: 5, defense: 0, initiative: 2, damageBonus: 2, armor: 0 },
    "rusty-hinges": { stage: 20, health: 29, offense: 10, defense: 5, initiative: 5, damageBonus: 3, armor: 0 },
    scorchibald: { stage: 30, health: 40, offense: 10, defense: 10, initiative: 5, damageBonus: 4, armor: 0 },
    "seymour-lots": { stage: 40, health: 49, offense: 10, defense: 15, initiative: 5, damageBonus: 5, armor: 0 },
    "sir-mortimer-gloom": { stage: 50, health: 68, offense: 10, defense: 15, initiative: 5, damageBonus: 6, armor: 0 },
    "count-snackula": { stage: 60, health: 71, offense: 15, defense: 25, initiative: 7, damageBonus: 7, armor: 0 },
    "tara-rasque": { stage: 70, health: 82, offense: 15, defense: 30, initiative: 7, damageBonus: 8, armor: 0 },
    lichard: { stage: 80, health: 98, offense: 15, defense: 35, initiative: 7, damageBonus: 9, armor: 0 },
  },
  /**
   * docs/design/library.md LIB-13: worked out from the numbers above by playing them thousands of times, for the library to say.
   * Changing one changes nothing in the game. Tests play them again and fail when one is no longer true.
   */
  workedOut: {
    /** BOSS-5: who each boss is made for: your own level, your Combat level, and the tier of your Sword and armor. */
    bossReady: {
      "hissy-fitz": { level: 3, combat: 3, tier: "stone" },
      "rusty-hinges": { level: 4, combat: 4, tier: "copper" },
      scorchibald: { level: 5, combat: 5, tier: "iron" },
      "seymour-lots": { level: 5, combat: 6, tier: "gold" },
      "sir-mortimer-gloom": { level: 6, combat: 7, tier: "diamond" },
      "count-snackula": { level: 7, combat: 7, tier: "darksteel" },
      "tara-rasque": { level: 7, combat: 8, tier: "mythreal" },
      lichard: { level: 8, combat: 8, tier: "adamantine" },
    },
    /** Out of 100 fights at full health and energy with no food: like that, and with both levels one lower or higher. */
    bossWins: { ready: 60, behind: 46, ahead: 72 },
  },
  /** docs/design/time.md, "Monthly blessings". "10%" means +10 percentage points. */
  blessings: {
    /** March fishing, April foraging, May mining: points added to the find chance. */
    findBonus: 10,
    /** January energy and February health: the maximum grows by max ÷ this (a tenth). */
    maxDivisor: 10,
    /** November: watered days a seed starts with. */
    novemberWateredDays: 1,
    /** December: points added to the Ranching chance for milk, eggs and dog adventures. */
    decemberRanchingBonus: 10,
  },
  /** docs/design/rooms.md: live games between players' phones. */
  rooms: {
    /** Seats a room has, villagers included, and how many must be taken to start. The user's (2026-12-26). */
    minPlayers: 2,
    maxPlayers: 8,
    /** Letters and digits in a room's code. Claude's pick. */
    codeLength: 6,
    /** How often a phone that is waiting asks the server. Claude's pick. */
    pollSeconds: 3,
    /** How long one tap on Invite friends lets people in. Claude's pick. */
    inviteMinutes: 5,
    /** How long the details phones leave for each other can be used (BE-18). The user's yes (2026-12-26). */
    detailsMinutes: 5,
    /** How long two phones try to connect. Claude's pick. */
    connectSeconds: 25,
    /** Silence before a phone shows as "Reconnecting". Claude's pick. */
    lostSeconds: 8,
    /** How long a room with a code lasts. Claude's pick. */
    roomHours: 4,
    /** How long a villager aims, and how long the turn of someone who's gone waits. Claude's picks, so nobody's time is wasted. */
    villagerSeconds: 1,
    awaySeconds: 4,
  },
  /** docs/design/golf.md. Distances are in the course's own units: 300 wide, 400 tall. */
  golf: {
    /** Shots each player has a hole. The user's (2026-12-26). */
    maxShots: 8,
    /** Claude's pick. */
    turnSeconds: 20,
    /** Claude's picks. */
    ballRadius: 7,
    holeRadius: 11,
    /** A shot at full power, a second; and the fastest a ball can go and still drop in. Claude's picks. */
    fullSpeed: 560,
    sinkSpeed: 230,
    /** What a second takes from a ball's speed: a fixed part, and a share of it. Claude's picks. */
    grass: { slow: 70, drag: 0.75 },
    soil: { slow: 330, drag: 2.5 },
    leaves: { slow: 260, drag: 2 },
    ice: { slow: 14, drag: 0.08 },
    /** The share of its speed a ball keeps off each thing, and through something it smashes. Claude's picks. */
    bounce: { fence: 0.78, hay: 0.55, rock: 0.85, cow: 0.8, chicken: 0.8, ball: 0.92, smash: 0.62 },
    /** No shot rolls longer than this. Claude's pick. */
    rollSeconds: 8,
    /**
     * GOLF-14: shots a villager thinks of, and the most their aim (degrees) and power (a share) can be off. Not very good, the user's
     * wish (2026-12-26); the numbers, and who is which, are Claude's picks.
     */
    villagers: {
      best: { tries: 30, aim: 7, power: 0.15 },
      fair: { tries: 16, aim: 12, power: 0.25 },
      easy: { tries: 9, aim: 17, power: 0.35 },
    },
  },
  /** docs/design/peachy-cart.md. Distances are in the track's own units: 1024 each way, and a cart is about 11 wide. */
  cart: {
    /** The user's (2026-12-28). */
    laps: 3,
    /** Before Go. Claude's pick. */
    countSeconds: 3,
    /** How the carts drive: a second's distance at full speed, how fast they get there, and how fast they turn (radians a second). From the test the user drove and called perfect (2026-12-28); the numbers are Claude's. */
    topSpeed: 122,
    gas: 0.85,
    brake: 150,
    backSpeed: 28,
    steer: 2.05,
    /** Grass: a share of full speed. Claude's pick, from the same test. */
    grass: 0.45,
    /** How near two carts' middles, or a cart's and a tree's, can be; and what's left of the speed after a bump. Claude's picks, from the same test. */
    reach: 10.5,
    treeReach: 9,
    bump: 0.97,
    /** CART-14: villagers' full speed, a share of everyone's. Who is which is golf's. Claude's picks. */
    villagers: { best: 0.98, fair: 0.93, easy: 0.88 },
    /** CART-6: how long the others have once somebody has finished, and the longest a race lasts. Claude's picks. */
    finishSeconds: 30,
    raceSeconds: 240,
    /** ROOM-28: how many times a second a phone says where its cart is. Claude's pick. */
    sends: 15,
  },
  /** docs/design/peachy-dash.md. Distances are in the level's own units: a runner is 16 wide and 26 tall. */
  dash: {
    /** Before Go. Claude's pick, as in Peachy Cart. */
    countSeconds: 3,
    /** Running: a second's distance at first and at full speed, how fast each is reached, and how fast one stops. Claude's picks, approved with the game (2026-12-28), to the villagers. */
    walkSpeed: 85,
    topSpeed: 155,
    quick: 460,
    slow: 48,
    stop: 620,
    /** Jumping: up, what's left of it when A is let go early, and what pulls down. */
    jump: 345,
    cut: 130,
    gravity: 950,
    /** How late after an edge, and how early before landing, A still jumps. */
    late: 0.08,
    early: 0.12,
    /** Off a squashed beetle or crow, and holding A. */
    bounce: 230,
    highBounce: 330,
    /** The ground pound: a stop in the air, the way down, and a stop on the ground. */
    poundWait: 0.14,
    poundSpeed: 460,
    poundStop: 0.16,
    /** Being hurt, until you're at the checkpoint, and how long nothing can hurt you there. */
    hurtSeconds: 0.9,
    safeSeconds: 1,
    /** DASH-19: villagers' full speed, a share of everyone's, and how often a danger catches them. Who is which is golf's. Claude's picks. */
    villagers: { best: { pace: 0.94, slips: 0.04 }, fair: { pace: 0.88, slips: 0.06 }, easy: { pace: 0.82, slips: 0.1 } },
    /** DASH-7: for the others once somebody has finished. The user's (2026-12-28). The longest a race lasts is Claude's pick. */
    finishSeconds: 30,
    raceSeconds: 300,
    /** ROOM-28. Claude's pick. */
    sends: 15,
  },
  /** docs/design/garden-snakes.md. Distances are in the field's own units. Claude's picks (2026-12-28), to tune once the user has played, unless they say otherwise. */
  snakes: {
    /** The field's side, and how much of it the screen's shorter side shows. */
    field: 1600,
    view: 400,
    /** A second's way, how far it can turn in one (degrees), and what boosting does to the first. */
    speed: 130,
    turn: 220,
    boost: 1.7,
    /** Length a second. */
    boostCost: 3,
    startLength: 10,
    /** How long a snake is drawn: this, and so much more for each length. */
    bodyStart: 70,
    bodyPer: 4,
    /** Half as wide as a new snake, how many times as wide one gets, and how much longer it is by then. */
    radius: 11,
    thickest: 2,
    thickAt: 300,
    /** Never fewer crops than this, and how near one is eaten, from the snake's rim. */
    crops: 150,
    cropReach: 7,
    /** What of a crashed snake's length turns into crops. */
    dropped: 0.6,
    safeSeconds: 2,
    villagerWait: 3,
    /** SNAKE-17, SNAKE-23: a phone nobody hears, and how long a game waits for its host's. The user's (2026-12-28). */
    goneSeconds: 3,
    hostSeconds: 60,
    /** Before it goes on again. */
    countSeconds: 3,
    /** SNAKE-18: how far ahead they look, how often one stops looking for a moment (of 100 looks, 8 a second), and how often one goes for somebody (the same). Who is which is golf's. */
    villagers: { best: { sees: 220, slips: 0.05, bold: 0.6 }, fair: { sees: 150, slips: 0.6, bold: 0.8 }, easy: { sees: 105, slips: 1.8, bold: 0.8 } },
    /** ROOM-28. */
    sends: 15,
  },
  /** docs/design/chess.md. */
  chess: {
    /** For each move. The user's (2026-12-26). */
    turnSeconds: 60,
    /** CHESS-10: how often a villager moves at random. All easy is the user's wish; the number is Claude's pick. */
    villagerRandom: 0.3,
  },
  /** docs/design/carrom.md. Distances are in the board's own units: 400 wide, frame and all. */
  carrom: {
    /** How many each side has, and how many sinking the striker gives back. The user's (2026-12-28). */
    pieces: 9,
    penalty: 1,
    /** Claude's pick, as in golf. */
    turnSeconds: 20,
    /** Claude's picks, to the end of this section. */
    pieceRadius: 9,
    strikerRadius: 13,
    /** How near a pocket's middle something falls in. */
    pocketRadius: 15.5,
    /** How many times a piece the striker weighs. */
    strikerWeight: 2,
    /** A shot at full power, a second; and what a second takes from a piece's speed: a fixed part, and a share of it. */
    fullSpeed: 1000,
    slow: 85,
    drag: 0.75,
    /** The share of its speed something keeps off the frame, and off another piece. */
    bounce: { frame: 0.75, piece: 0.92 },
    /** No shot goes on longer than this. */
    rollSeconds: 6,
    /** CARROM-13: shots a villager thinks of, and the most their aim (degrees) and power (a share) can be off. All easy is the user's wish. */
    villager: { tries: 2, aim: 14, power: 0.3 },
  },
  /** docs/design/poker.md. Chips are only for the game. */
  poker: {
    /** What everyone starts with. The user's (2026-12-26). */
    chips: 200,
    /** Small and big, one pair a level; the last stays. It starts at the user's 1 and 2; the rest is Claude's pick, for the user's 15 minutes a game. */
    blinds: [[1, 2], [2, 4], [4, 8], [8, 16], [15, 30], [30, 60], [60, 120], [100, 200]],
    handsPerLevel: 3,
    /** Claude's pick, as in golf. */
    turnSeconds: 20,
    /** How long a hand's end is up: won because everyone folded, or with cards shown, and for each round of cards dealt after the last bet. Claude's picks. */
    foldedSeconds: 2.5,
    shownSeconds: 5,
    dealSeconds: 1,
    /**
     * POKER-13: how villagers play. `guesses`: hands they imagine to see how good theirs is. They call when their chance is above `calls`
     * times what the pot asks, and `cheap` of the time anyway when it costs a big blind or less. They raise hands from `good` up `raises` of
     * the time, and bluff `bluffs` of it. Claude's picks.
     */
    villager: { guesses: 40, calls: 1.1, cheap: 0.4, good: 0.65, raises: 0.35, bluffs: 0.04 },
  },
  /** docs/design/mexican-train.md. */
  train: {
    /** The highest number on a domino. The user's (2026-12-28). */
    most: 12,
    /** How many dominoes each gets, by how many play: the first line that fits. The user's (2026-12-28). */
    dealt: [{ players: 4, each: 15 }, { players: 6, each: 12 }, { players: 8, each: 10 }],
    /** Claude's pick, approved by the user: more than golf's, because there's a whole hand to look through. */
    turnSeconds: 30,
    /** How long a domino takes to its train, or out of the boneyard, before the next turn starts. Claude's pick. */
    showSeconds: 0.8,
  },
} as const;
