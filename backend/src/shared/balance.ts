// Every game number: prices, odds, XP, costs, starting values. The design docs in docs/design/
// refer to these by name (`balance.player.startEnergy`) and never repeat the values, so the two
// can't drift. Change a number here, and only after the user agrees (CLAUDE.md).
//
// Each number is the user's unless its comment says "Claude's pick", which means the user left it
// to Claude ("you pick for now") and it can be revisited.
//
// Shared by the server (which decides everything) and the page (which may show a number, never
// decide with it). Plain data only: no functions, no imports.

export const balance = {
  /** docs/design/player.md */
  player: {
    /** A new character's energy, and its maximum. */
    startEnergy: 100,
    /** A new character's health, and its maximum. */
    startHealth: 10,
    /** Character level = ⌊sum of skill levels ÷ this⌋ + 1. */
    skillLevelsPerCharacterLevel: 10,
    /** Max energy added by each character level above 1. */
    energyPerLevel: 10,
    /** Max health added by each character level above 1. */
    healthPerLevel: 1,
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
    /** Success chance in percent before levels; each level adds 1 (level 1 is this + 1). The user's; 59 since 2026-12-22. */
    baseChance: 59,
    /** The chance never goes above this. */
    maxChance: 100,
    /** XP for every try the server accepts, success or not. */
    xpPerTry: 1,
    /** Going from level L to L + 1 takes L × this XP. */
    xpPerLevel: 10,
    /** Points a tool adds to its skill's chance, for each tier above Wooden. */
    toolBonusPerTier: 5,
    /**
     * Uses in a new tool, by tier. Wooden to Gold are the user's; Diamond carries on their steps of 50,
     * approved by the user (2026-12-22).
     */
    toolDurability: { wooden: 100, stone: 150, iron: 200, gold: 250, diamond: 300 },
  },
  /** docs/design/gathering.md */
  gathering: {
    /**
     * Each tier of Fishing pole, Pickaxe and Axe: the energy a go costs, found or not, and the die
     * for how many of the common find it brings (1 to findDie). The dice are the user's; the
     * energy is Claude's pick, approved by the user (2026-12-21).
     */
    tools: {
      wooden: { energyPerGo: 10, findDie: 1 },
      stone: { energyPerGo: 9, findDie: 2 },
      iron: { energyPerGo: 8, findDie: 3 },
      gold: { energyPerGo: 7, findDie: 4 },
      diamond: { energyPerGo: 6, findDie: 5 },
    },
    /**
     * GATHER-5, GATHER-10: the dice a hit rolls, the stage each opens at, and its sides: the highest number
     * finds the item. "seasonal" is the place's own find. The user's (2026-12-22); the fish's die too.
     */
    dice: {
      fishing: [
        { find: "trout", from: { world: 1, stage: 1 }, die: 1 },
        { find: "seasonal", from: { world: 3, stage: 1 }, die: 10 },
      ],
      mining: [
        { find: "stone", from: { world: 1, stage: 1 }, die: 1 },
        { find: "coal", from: { world: 1, stage: 5 }, die: 2 },
        { find: "iron-ore", from: { world: 2, stage: 1 }, die: 3 },
        { find: "gold-ore", from: { world: 2, stage: 5 }, die: 6 },
        { find: "seasonal", from: { world: 3, stage: 1 }, die: 10 },
        { find: "uncut-diamond", from: { world: 3, stage: 5 }, die: 20 },
      ],
      foraging: [
        { find: "oak-wood", from: { world: 1, stage: 1 }, die: 1 },
        // The user's, from Claude's suggestion (2026-12-23).
        { find: "honey", from: { world: 2, stage: 1 }, die: 3 },
        { find: "seasonal", from: { world: 3, stage: 1 }, die: 10 },
      ],
    },
  },
  /** docs/design/stages.md. The user's (2026-12-22). */
  stages: {
    /** Goes that find something to clear a stage. */
    catchesPerStage: 10,
    /** Stages in each world: 1-1 to 1-10, then 2-1. */
    stagesPerWorld: 10,
    /** Points each cleared stage takes off that activity's chance of a find. The user's (2026-12-23). */
    harderPerStage: 1,
    /** The chance never goes below this. The user's (2026-12-22). */
    lowestChance: 5,
  },
  /** docs/design/town.md */
  shops: {
    /** What each townsperson pays per item, in Peachies. Someone who isn't listed for an item doesn't buy it. */
    buys: {
      // The seasonal fish at 50 are Claude's pick (2026-12-22), to match the other seasonal finds.
      gill: { trout: 5, "bloom-bass": 50, "sunburn-trout": 50, "pumpkin-perch": 50, "frostbite-flounder": 50 },
      // Raw things only: nobody buys cut jewels for now (the user, 2026-12-22).
      rocky: { stone: 2, coal: 5, "iron-ore": 10, "gold-ore": 25, "uncut-diamond": 100, "uncut-bloomstone": 50, "uncut-sunburst-ruby": 50, "uncut-amberleaf": 50, "uncut-frost-sapphire": 50 },
      // Coffee Beans at 40 match the other crops: Claude's pick (2026-12-22).
      petunia: { strawberry: 40, peach: 40, pumpkin: 40, "coffee-beans": 40, thistle: 40 },
      walter: { "oak-wood": 2, "fairy-truffle": 50, "golden-honeycomb": 50, "royal-acorn": 50, "frostcap-mushroom": 50 },
      marnie: { bone: 15, "serpent-scale": 15, "tuft-of-fur": 15 },
      // Mayonnaise and Cheese pay 15 more than what goes in them: the user's, from Claude's suggestions (2026-12-22).
      daisy: { milk: 20, egg: 10, mayonnaise: 45, cheese: 75 },
    },
    /** A better Fishing pole, Pickaxe, Axe or Watering can; Wooden is the free starter. Claude's pick, approved by the user (2026-12-21). */
    toolPrices: { wooden: 0, stone: 100, iron: 250, gold: 500, diamond: 1000 },
    /** A better Sword or Milk pail. Claude's pick, approved by the user (2026-12-21). */
    smallToolPrices: { wooden: 0, stone: 50, iron: 125, gold: 250, diamond: 500 },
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
    fillEnergy: 1,
    /** Milking a cow or gathering from a chicken. */
    collectEnergy: 1,
    /** One dog adventure. */
    adventureEnergy: 5,
  },
  /** docs/design/crafting.md. The user's, from Claude's suggestions (2026-12-22). */
  crafting: {
    /** What Walter asks for a workbench. */
    workbenchCost: { "oak-wood": 25, stone: 25, gold: 25 },
    /** Energy for every craft. */
    energy: 10,
    /** What each recipe takes, by what it makes, in the workbench's order. */
    recipes: {
      "stone-fishing-pole": { "oak-wood": 4, stone: 1 },
      "stone-pickaxe": { "oak-wood": 2, stone: 3 },
      "stone-axe": { "oak-wood": 2, stone: 3 },
      "stone-watering-can": { "oak-wood": 1, stone: 4 },
      "stone-sword": { "oak-wood": 1, stone: 2 },
      "stone-milk-pail": { "oak-wood": 2, stone: 1 },
      // The Stone recipes with ingots for the stone.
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
    },
  },
  /** docs/design/kitchen.md. The user's (2026-12-22). */
  kitchen: {
    /** What Walter asks for a kitchen. */
    cost: { "oak-wood": 50, stone: 50, gold: 50 },
    /** Energy for every dish. */
    energy: 1,
    /** What each dish takes, by what it makes. */
    recipes: {
      "scrambled-eggs": { coal: 1, egg: 1 },
      "cooked-fish": { coal: 1, trout: 1 },
      coffee: { coal: 1, "coffee-beans": 1 },
    },
  },
  /** docs/design/kitchen.md: what eating one gives, never past the maximum. The user's (health 2026-12-22, energy doubled 2026-12-23). */
  food: {
    "scrambled-eggs": { health: 3, energy: 10 },
    // The same as Scrambled Eggs for now.
    "cooked-fish": { health: 3, energy: 10 },
    // The most energy of any food (the user, 2026-12-23): Cheese stays below it.
    coffee: { health: 0, energy: 50 },
    milk: { health: 1, energy: 6 },
    yogurt: { health: 5, energy: 40 },
    // Claude's suggestion, approved by the user (2026-12-23).
    cheese: { health: 8, energy: 45 },
  },
  /** docs/design/smelters.md. The user's (2026-12-22). */
  smelting: {
    /** The first smelter's cost in Stone and in Peachies; each one after doubles both. */
    firstCost: 50,
    /** What loading one takes, by what it makes, in the order the pop-up asks. */
    recipes: {
      "iron-ingot": { "iron-ore": 1, coal: 1 },
      "gold-ingot": { "gold-ore": 1, coal: 1 },
      coal: { "oak-wood": 2 },
    },
    /** Energy to load one, and to take out what it made. */
    loadEnergy: 1,
    takeEnergy: 1,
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
    loadEnergy: 1,
    takeEnergy: 1,
  },
  /** docs/design/casino.md */
  casino: {
    /** Each Slots or Blackjack play (a spin or a Blackjack hand) costs these Peachies and energy, taken when it starts. */
    playGold: 2,
    playEnergy: 5,
    /** A win pays back this many Peachies. */
    winGold: 3,
    /** Slots: a d100 of this or more wins. */
    slotsWinFrom: 51,
    /** Blackjack: the dealer draws until this or more. */
    dealerStandsOn: 17,
    /** Solitaire: free, but each new game costs this energy. The user's (2026-12-22). */
    solitaireEnergy: 5,
    /** Solitaire: what a win pays. The user's (2026-12-22). */
    solitaireWinGold: 10,
  },
  /** docs/design/hay-there.md. The energy and the Peachies are the user's (2026-12-22); the rest is Claude's
   *  pick, made harder twice at the user's request the same day. */
  hayThere: {
    /** What a run costs, taken when it starts. */
    energy: 1,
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
  /** docs/ux/todos.md. The user's (2026-12-23). */
  todos: {
    /** With less energy than this, the only thing to do is sleep. */
    sleepBelow: 10,
  },
  /** docs/ux/misc.md. All the user's (2026-12-22). */
  misc: {
    /** The dice, by their sides. */
    dice: [2, 4, 6, 8, 10, 12, 20, 100],
    /** Where the Life Counter starts and resets to. */
    lifeStart: 20,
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
  /** docs/design/news-board.md. All the user's (2026-12-22). */
  jobs: {
    /** Jobs on the board once it's filled each game day. */
    onBoard: 3,
    /** How many of the item each job asks for. */
    quantity: 10,
    /** A job pays this many times what a shop pays for the same items. */
    payTimes: 2,
    /** Game days a job stays up, counting the day it appears. */
    lastsDays: 7,
    /** The most hearts with each townsperson; each job adds one. */
    maxHearts: 10,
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
    /** Watered days a crop needs before it's ripe. */
    daysToRipen: 10,
    /** Energy to water one slot, by the Watering can's tier. */
    waterEnergy: { wooden: 5, stone: 4, iron: 3, gold: 2, diamond: 1 },
    /** Energy to harvest one slot, with any Watering can. The user's (2026-12-22). */
    harvestEnergy: 1,
    /** Peachies for Plot 2; each plot after costs double the one before. Plot 1 is free. */
    secondPlotPrice: 250,
    /** An abundant harvest rolls a d3; on this roll it gives abundantCrops instead of 1. */
    abundantOnD3: 3,
    abundantCrops: 2,
  },
  /** docs/design/combat.md */
  combat: {
    /** A gather that finds nothing rolls a d20; this or lower starts a battle (blessings change it). */
    battleUpTo: 2,
    /** Every enemy's health. */
    enemyHealth: 6,
    /** Your attack: a d(this) + the Sword tier's attackBonus. The bonuses are Claude's pick, approved by the user (2026-12-21). */
    attackDie: 4,
    attackBonus: { wooden: 1, stone: 2, iron: 3, gold: 4, diamond: 5 },
    /** The enemy's hit back: a d(this). */
    enemyHitDie: 2,
    /** Energy for each try to Run, or what's left if that's less. The user's (2026-12-22). */
    runEnergy: 1,
    /** After losing: your health and energy. */
    lostHealth: 1,
    lostEnergy: 0,
  },
  /** docs/design/time.md, "Monthly blessings". "10%" means +10 percentage points. */
  blessings: {
    /** March fishing, April foraging, May mining: points added to the find chance. */
    findBonus: 10,
    /** January energy and February health: the maximum grows by max ÷ this (a tenth). */
    maxDivisor: 10,
    /** June fish, July jewels and August discoveries: the seasonal die's roll from which it's found. June's is Claude's pick (2026-12-22). */
    rareFrom: 9,
    /** September: the highest d20 that starts a battle. */
    septemberBattleUpTo: 1,
    /** October: the highest d20 that starts a battle. */
    octoberBattleUpTo: 4,
    /** November: watered days a seed starts with. */
    novemberWateredDays: 1,
    /** December: points added to the Ranching chance for milk, eggs and dog adventures. */
    decemberRanchingBonus: 10,
  },
} as const;
