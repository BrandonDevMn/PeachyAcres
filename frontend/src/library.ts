import { jobPrice, peachies } from "@shared/money";
import { balance } from "@shared/balance";
import { BLESSING_TEXT } from "@shared/blessing-text";
import { CROPS, WINTURR_ABOUT, cropsFor } from "@shared/crops";
import { ITEMS, type ItemId, itemName } from "@shared/items";
import { MONTH_NAMES } from "@shared/months";
import { findDice } from "@shared/chance";
import { DUNGEON, monsterHealth } from "@shared/delving";
import { POND } from "@shared/ponds";
import { DAIRY, dairyNeeds } from "@shared/creameries";
import { SMELTS, smeltNeeds } from "@shared/smelting";
import { MONSTER_MOVES, MOVE_NAMES, type MoveId } from "@shared/combat";
import { BOSSES } from "@shared/bosses";
import type { MonsterId } from "@shared/types";
import { TOOL_KINDS, type Tool, tierWord, toolInfo, toolsOf } from "@shared/tools";
import { TUNNEL } from "@shared/tunnels";
import { stageName } from "@shared/stages";
import { FISH_BY_RARITY, FISH_SETS, FISH_SET_IDS, RARITIES } from "@shared/fish";
import { RARITY_NAME, oddsText } from "./rarity";
import type { DiceSkill, Month, RealMonth } from "@shared/types";
import { WOODLAND } from "@shared/woodlands";
import { HONEY_FROM, CATEGORY_NAME, categoryOf, gainText, months, originOf, toolLine } from "./itemInfo";
import { heartsText } from "./components/Hearts";
import { fieldIcon, gameIcon, itemIcon, menuIcon, personIcon, skillPicture } from "./icons";

// What Shelf Help's books say, docs/design/library.md. Every number is read from balance.ts (LIB-3),
// so a book can't go out of date when a number changes. When a rule changes, change its book too.

/** Paige Turner's words: drafted by Claude at the user's request and kept by the user (2026-12-21). */
export const PAIGE = {
  name: "Paige Turner",
  menuLine: "Has read every book twice",
  greetings: ["Shhh! The books are napping.", "Looking something up? You've come to the write place.", "I'd tell you a joke about paper, but it's tearable."],
} as const;

export interface BookSection {
  title?: string;
  lines: string[];
  /** Only with Beta features on (MISC-18). */
  beta?: true;
}
export interface Book {
  id: string;
  title: string;
  /** One line under the title in the list. */
  about: string;
  icon: string;
  sections: BookSection[];
  /** What it's called with Beta features off, when that differs (MISC-18). */
  plain?: { title: string; about: string; icon: string };
}

const B = balance;
const n = (x: number) => x.toLocaleString("en-US");
/** "2 Oak Wood and 3 Stone", "25 Oak Wood, 25 Stone and 25 Peachies". */
const costText = (cost: Record<string, number>) => {
  const parts = Object.entries(cost).map(([id, x]) => `${n(x)} ${itemName(id as ItemId)}`);
  return parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
};
const percent = (chance: number) => `${Math.round(chance * 100)}%`;
/** A d-sided die landing on `from` or more. */
const atLeast = (from: number, sides: number) => percent((sides - from + 1) / sides);
/** GATHER-5, GATHER-10: "Coal 50% of the time from stage 05". */
const findLines = (gather: DiceSkill) => findDice(gather, FIRST).filter((d) => d.sides > 1).map((d) => `${itemName(d.itemId)}: ${d.percent}% of the time, from stage ${stageName(d.from)}.`);
const FIRST = { world: 1, stage: 1 };
/** SKILL-4, SKILL-10: the chance at level 1 with a Wooden tool. */
const START = B.skills.baseChance + 1 + B.skills.toolBonus;
const MONTHS: readonly Month[] = ["sprong", "soomer", "fumble", "winturr"];
const REAL_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

type Buyer = keyof typeof B.shops.buys;
const SHOP: Record<Buyer, string> = { gill: "Gill at Off the Hook", rocky: "Rocky at Rock Bottom", petunia: "Petunia at Seed You Later", walter: "Walter at Nailed It", marnie: "Marnie at Bone to Pick", daisy: "Daisy at The Moo-tique" };

/** Who buys an item, and for how much, or null. */
export function sellsFor(id: string): string | null {
  for (const [who, prices] of Object.entries(B.shops.buys)) {
    const price = (prices as Partial<Record<string, number>>)[id];
    if (price !== undefined) return `${SHOP[who as Buyer]} pays ${peachies(price)}`;
  }
  return null;
}

/** LIB-4: one entry for every item in the game, in the Bag's order. */
export interface ItemEntry {
  id: ItemId;
  name: string;
  icon: string;
  lines: string[];
}
export const ITEM_ENTRIES: readonly ItemEntry[] = ITEMS.map(({ id, name }) => {
  if (id === "gold") return { id, name, icon: itemIcon(id), lines: ["Money. Earned by selling what you catch, dig up, grow and collect."] };
  const tool = toolInfo(id);
  return {
    id,
    name,
    icon: itemIcon(id),
    lines: [
      `${CATEGORY_NAME[categoryOf(id)!]}. ${originOf(id)}.`,
      ...(tool ? [`${toolLine(tool)}.`, ...(tool.price === null ? [] : [tool.price === 0 ? "Free when you have none." : `Costs ${peachies(tool.price)}.`])] : []),
      ...(sellsFor(id) ? [`${sellsFor(id)}.`] : []),
    ],
  };
});

const TOOL_NAME: Record<(typeof TOOL_KINDS)[number], string> = { "fishing-pole": "Fishing pole", pickaxe: "Pickaxe", axe: "Axe", "watering-can": "Watering can", sword: "Sword", "milk-pail": "Milk pail", armor: "Armor" };
const TOOL_SHOP: Partial<Record<(typeof TOOL_KINDS)[number], Buyer>> = { "fishing-pole": "gill", pickaxe: "rocky", axe: "walter", "watering-can": "petunia", sword: "marnie", "milk-pail": "daisy" };

/** "Rib Rattler (1 to 8 damage, recharges on a d6)". */
const moveText = (id: MoveId, bonus = 0) => {
  const m = B.combat.moves[id];
  return `${MOVE_NAMES[id]} (${1 + m.damageBonus + bonus} to ${m.damageDie + m.damageBonus + bonus} damage${m.rechargeDie ? `, recharges on a d${m.rechargeDie}` : ""})`;
};
const ENEMY_NAMES: Record<MonsterId, string> = { rattlebones: "Rattlebones", "pond-serpent": "Pond Serpent", sasquatch: "Sasquatch" };
const MONSTERS = Object.keys(ENEMY_NAMES) as MonsterId[];
/** BOSS-1: the first and last stage with one. */
const [FIRST_BOSS, LAST_BOSS] = [B.bosses[BOSSES[0].id].stage, B.bosses[BOSSES.at(-1)!.id].stage];

/** Where a tier comes from: "free", "1,000 Peachies", "made at your workbench". */
const priceOf = (t: Tool) => (t.price === 0 ? "free" : t.price !== null ? peachies(t.price) : "made at your workbench");

/** LIB-2: the books, in the order they stand on the shelf. The items have their own page. */
export const BOOKS: readonly Book[] = [
  {
    id: "start",
    title: "Getting started",
    about: "Energy, health, sleep and your first day",
    icon: menuIcon("your-page"),
    sections: [
      {
        lines: [
          "You start with nothing but a farm. Visit the shops in town: each gives you your first tool free.",
          "Todos is where the game opens. It lists what there is to do, and most of it takes one tap. Handle all does every one-tap job your energy, Feed and tools can cover.",
          "Then fish, mine or forage, sell what you find, and use the Peachies for seeds, animals and better tools.",
        ],
      },
      {
        title: "Without the internet",
        lines: [
          "Your farm needs the internet. Solitaire, Dice, the Life Counter and these books don't: with no connection the game offers you those.",
          "Offline mode, in Settings, keeps you to them on purpose, until you tap Go online.",
        ],
      },
      {
        title: "Energy and health",
        lines: [
          `You start with ${B.player.startEnergy} energy and ${B.player.startHealth} health. Most things you do cost energy.`,
          "Sleeping fills both up and moves you to the next day. You can sleep whenever you like, except in a battle.",
          "If you tap something you don't have the energy for, you can eat something from your Bag right there, or go to sleep.",
          "Time only moves when you sleep.",
        ],
      },
      {
        title: "Your Bag",
        lines: [
          "It holds as much as you like. Tap an item for everything about it: what it does, what it's used in, how a tool compares with the one you're using, and what you can do with it.",
          "With more than a few things in it, you can search, sort, and switch between pictures and a list.",
          "Sell anything a shop buys right from your Bag, at the shop's price. The Sell button there shows only what can be sold, and who buys it. A shop's own Sell button opens the same thing for that shop.",
          "What no shop buys can be thrown away, tools included, but not Peachies or medals. You get nothing back.",
        ],
      },
      {
        title: "Your screen and sound",
        lines: [
          "Your phone's screen stays awake while the game is open. To save battery, switch that off in Settings.",
          "Sounds and music are off until you switch them on in Settings. With your phone on silent, the game is silent too.",
        ],
      },
      {
        title: "More farmers",
        lines: [`Your passkey can have up to ${B.account.maxFarmers} farmers, each with their own farm, bag and Peachies. Switch or start a new one in Settings. They can join the same guild and share its chest.`],
      },
    ],
  },
  {
    id: "seasons",
    title: "The seasons",
    about: "What each one brings",
    icon: menuIcon("sleep"),
    sections: [
      { lines: [`Each season lasts ${B.time.daysPerMonth} days, and a year is four seasons. The season decides what you can plant. Fishing, mining and foraging are the same all year.`] },
      ...MONTHS.map((m) => ({
        title: MONTH_NAMES[m],
        lines: [
          ...cropsFor(m).map((c) => `Plant: ${c.name}. ${c.about}`),
          ...(cropsFor(m).length ? [] : [`Plant: nothing new. ${WINTURR_ABOUT}`]),
        ],
      })),
    ],
  },
  {
    id: "gathering",
    title: "Fishing, mining and foraging",
    about: "Chances, finds and what they cost",
    icon: menuIcon("fishing"),
    sections: [
      {
        lines: [
          `At skill level 1 with a Wooden tool you find something ${START}% of the time. Each level adds 1%, and better tools add more.`,
          `A go costs ${B.skills.toolEnergy.wooden} energy with a Wooden tool, down to ${B.skills.toolEnergy.necronium} with a Necronium one, whether or not you find anything.`,
          `Fish at ${POND.name}, mine in ${TUNNEL.name} and forage in ${WOODLAND.name}. They're open all year.`,
        ],
      },
      {
        title: "What you find",
        lines: [
          "Every find brings Stone when you mine and Oak Wood when you forage. Fishing always brings one fish.",
          "In the mine and the woods, later stages add more. Each one is its own chance, so one go can bring back several. They depend on the stage you're playing, so going back to an early one finds less.",
          "Whatever the tool, everything comes one at a time. Better tools find something more often and take less energy.",
        ],
      },
      {
        title: "At the pond",
        lines: [
          `Every fish has a rarity: ${RARITIES.map((r) => `${RARITY_NAME[r]} ${oddsText(r)}`).join(", ")}. Those are the odds each time you catch something.`,
          "The odds never change. Fishing levels and better poles only make you catch something more often, for less energy.",
          `Gill pays by rarity: ${RARITIES.map((r) => `${RARITY_NAME[r]} ${peachies(B.shops.buys.gill[FISH_BY_RARITY[r][0]!])}`).join(", ")}.`,
          "A catch comes up as a card, glowing in its rarity's color. It turns over by itself after a moment. With Auto on, an Epic, Legendary or Mythic fish stays up longer before the next cast.",
        ],
      },
      {
        title: "The fish sets",
        lines: [
          `There are ${FISH_SET_IDS.length} sets of fish. Core fish are in the pond all year, and each season brings its own set, which leaves with it and comes back the next year.`,
          "Every fish of a rarity in the pond is as likely as the others.",
          ...FISH_SET_IDS.flatMap((set) => [
            `${set === "core" ? "Core" : MONTH_NAMES[set]}. ${RARITIES.map((r) => `${RARITY_NAME[r]}: ${FISH_SETS[set][r].map((id) => itemName(id)).join(", ")}`).join(". ")}.`,
          ]),
        ],
      },
      { title: "In the mine", lines: [...findLines("mining"), "Sand smelts into Glass."] },
      { title: "In the woods", lines: findLines("foraging") },
      {
        title: "Stages",
        lines: [
          `Mining and foraging each start at stage ${stageName(1)}. Find something on ${B.stages.catchesPerStage} goes and you move up one. There's no last stage.`,
          "A go counts once, however much it brings back. Misses don't count, but never set you back.",
          `It gets harder as you go: every ${B.stages.harderEvery} stages take ${B.stages.harderBy}% off your chance of a find, never below ${B.stages.lowestChance}%. The mine's later stages have more to find.`,
          "You can go back to any stage you've cleared, where finds are easier but fewer kinds turn up. You keep what you find and the XP, but only your furthest stage moves you up.",
          "You never lose a stage, whatever the season. Fishing has no stages.",
        ],
      },
      {
        title: "The mine's bosses",
        lines: [
          `In the mine, every tenth stage from ${FIRST_BOSS} to ${LAST_BOSS} is a boss and nothing else. Beat it and the next stage opens. There's nothing to mine there, so if you're not ready, go back a stage. You keep what you find, but it won't move you up.`,
          "You choose when to fight, with the Fight button. Bring a Sword and armor, and food if you have it. Lose or run, and you can try again as often as you like.",
          ...BOSSES.map((b) => `Stage ${B.bosses[b.id].stage}: ${b.name}, ${B.bosses[b.id].health} health. ${[...MONSTER_MOVES[b.id]].reverse().map((id) => moveText(id, B.bosses[b.id].damageBonus)).join(", ")}. Drops ${itemName(b.drop)}, which Marnie buys for ${peachies(B.shops.buys.marnie[b.drop])}.`),
          "Go back to a boss's stage and you can fight it again. It drops its item every time.",
        ],
      },
    ],
  },
  {
    id: "tools",
    title: "Tools",
    about: "All ten tiers of all six tools, and armor",
    icon: itemIcon("diamond-pickaxe"),
    sections: [
      { lines: [`Each tier above Wooden adds ${B.skills.toolBonusPerTier}% to your chances. A better Sword hits harder and more often. Shops give the Wooden ones and sell Iron ones. The rest you make at your workbench. Own as many as you like, and pick which one to use.`,
        `Tools wear out. A new Wooden one lasts ${B.skills.toolDurability.wooden} uses, up to ${B.skills.toolDurability.necronium} for a Necronium one. Every try takes one use, whether or not it works. After the last one it breaks and is gone.`,
        "Watering, harvesting, milking and sending dogs take one use for each crop, animal or dog.",
        "A Wooden one is free whenever you have none of that tool."] },
      ...TOOL_KINDS.map((kind) => ({
        title: TOOL_NAME[kind],
        lines: [TOOL_SHOP[kind] ? `From ${SHOP[TOOL_SHOP[kind]!]}.` : "Only made at your workbench. Wearing some takes damage off every hit. Each hit you take uses it once; a miss doesn't.", ...toolsOf(kind).map((t) => `${tierWord(t.tier)} (${priceOf(t)}): ${toolLine(t)}`)],
      })),
    ],
  },
  {
    id: "crafting",
    title: "The workbench",
    about: "Making your own tools and armor",
    icon: menuIcon("workbench"),
    sections: [
      {
        lines: [
          `Walter builds you a workbench for ${costText(B.crafting.workbenchCost)}. You only need one, and it never wears out. Find it under Your farm.`,
          `Pick a recipe there to turn wood, and stone or ingots, into a tool. Each craft also takes ${B.crafting.energy} energy, and it always works.`,
          "A tool you make is just as good as one from a shop. Armor is only made here, each kind from one material.",
        ],
      },
      { title: "Recipes", lines: Object.entries(B.crafting.recipes).map(([id, needs]) => `${itemName(id as ItemId)}: ${costText(needs)}${id === "cooked-fish" ? ", or any other Common fish" : ""}`) },
    ],
  },
  {
    id: "kitchen",
    title: "The kitchen",
    about: "Cooking, and what food does",
    icon: menuIcon("kitchen"),
    sections: [
      {
        lines: [
          `Walter builds you a kitchen for ${costText(B.kitchen.cost)}. You only need one. Find it under Your farm.`,
          `Each dish also takes ${B.kitchen.energy} energy, and it always works.`,
        ],
      },
      { title: "Recipes", lines: Object.entries(B.kitchen.recipes).map(([id, needs]) => `${itemName(id as ItemId)}: ${costText(needs)}`) },
      {
        title: "Eating",
        lines: [
          ...Object.entries(B.food).map(([id, food]) => `${itemName(id as ItemId)}: ${gainText(food)}.`),
          "Tap food in your Bag to eat it, or drink it. It never takes you past your maximum, and you can't eat what would give you nothing.",
          "In a battle, eat with the Item button. It uses your turn, so the monster hits back.",
        ],
      },
    ],
  },
  {
    id: "smelters",
    title: "Smelters",
    about: "Ingots from ore, Glass from Sand, Coal from wood",
    icon: menuIcon("smelters"),
    sections: [
      {
        lines: [
          `Walter builds smelters. The first costs ${n(B.smelting.firstCost)} Stone and ${n(B.smelting.firstCost)} Peachies, and each one after costs double. Find them under Your farm.`,
          `Loading one costs ${B.smelting.loadEnergy} energy, and it's done after a night's sleep. Taking it out costs ${B.smelting.takeEnergy} energy, and it waits until you do.`,
          "Ingots make tools at your workbench, and Walter builds an aquarium with Glass. Nobody buys either for now.",
        ],
      },
      { title: "Recipes", lines: SMELTS.map((s) => `${itemName(s.ingot)}: ${costText(smeltNeeds(s.ore))}`) },
    ],
  },
  {
    id: "creamery",
    title: "The creamery",
    about: "Mayonnaise, Cheese and Yogurt from Milk",
    icon: menuIcon("creamery"),
    sections: [
      {
        lines: [
          `Walter builds creameries. The first costs ${n(B.creamery.firstCost)} Oak Wood, Stone and Peachies, and each one after costs double. Find them under Your farm.`,
          `Loading one costs ${B.creamery.loadEnergy} energy, and it's done after a night's sleep. Taking it out costs ${B.creamery.takeEnergy} energy, and it waits until you do.`,
          `Daisy buys Mayonnaise for ${peachies(B.shops.buys.daisy.mayonnaise)} and Cheese for ${peachies(B.shops.buys.daisy.cheese)}. Nobody buys Yogurt for now.`,
          "Cheese and Yogurt are food. Mayonnaise can't be eaten on its own.",
        ],
      },
      { title: "Recipes", lines: [...DAIRY.map((id) => `${itemName(id)}: ${costText(dairyNeeds(id))}`), `Honey turns up when you forage, from stage ${HONEY_FROM}.`] },
    ],
  },
  {
    id: "aquarium",
    title: "The aquarium",
    about: "A tank for your favorite fish",
    icon: menuIcon("aquarium"),
    sections: [
      {
        lines: [
          `Walter builds you an aquarium for ${costText(B.aquarium.cost)}. You only need one. Find it under Your farm.`,
          "Glass comes from Sand and Coal in a smelter, and Sand comes from the mine.",
          `It holds ${B.aquarium.capacity} fish, of any kind. Adding one or taking it out is free.`,
          "Fish in the tank never need feeding, and stay until you take them out. They aren't in your Bag, so they can't be sold or cooked.",
        ],
      },
    ],
  },
  {
    id: "bonfire",
    title: "The bonfire",
    about: "A fire to watch at night",
    icon: menuIcon("bonfire"),
    sections: [
      {
        lines: [
          `Walter builds you a bonfire for ${costText(B.bonfire.cost)}. You only need one. Find it under Your farm.`,
          "It's only to look at. It never goes out and needs no more wood. The button in its corner fills the whole screen with it.",
        ],
      },
    ],
  },
  {
    id: "monsters",
    title: "Delving and monsters",
    about: "The dungeon, who's in it and how to win",
    icon: menuIcon(DUNGEON.picture),
    plain: { title: "Swords and fighting", about: "How a fight works, for the mine's bosses", icon: itemIcon("iron-sword") },
    sections: [
      {
        beta: true,
        title: "The dungeon",
        lines: [
          `${DUNGEON.name} goes down stage by stage, with no end. Win a fight on your deepest stage and the next one opens. You never lose a stage, and you can go back to any you've cleared.`,
          "Each fight is with Rattlebones, the Pond Serpent or Sasquatch, whoever turns up. Nothing jumps out while you fish, mine or forage. The mine has bosses, though, and you choose when to fight them.",
          `A monster has ${monsterHealth(1)} health on stage ${stageName(1)} and ${B.delving.healthPerLevel} more each stage. Every ${B.delving.strongEvery}th stage holds a stronger one, with ${B.delving.strongTimes} times the health: ${monsterHealth(B.delving.strongEvery)} on stage ${stageName(B.delving.strongEvery)}, ${monsterHealth(2 * B.delving.strongEvery)} on ${stageName(2 * B.delving.strongEvery)}.`,
        ],
      },
      {
        beta: true,
        title: "The monsters",
        lines: [
          `They get stronger as you go down: one more offense, defense and initiative every ${B.combat.monsters.rattlebones.offenseEvery} stages, and one more damage every ${B.combat.monsters.rattlebones.damageEvery}.`,
          ...MONSTERS.map((id) => `${ENEMY_NAMES[id]}: ${[...MONSTER_MOVES[id]].reverse().map((m) => moveText(m)).join(", ")}.`),
          "A strong move is ready when the monster rolls a one on its recharge die, and then it always uses it.",
          `Win and you get a keepsake that Marnie buys for ${peachies(B.shops.buys.marnie.bone)}.`,
        ],
      },
      {
        title: "Fighting",
        lines: [
          `Starting a fight takes ${B.delving.startEnergy} energy, and you need a Sword. Each attack takes more: ${B.skills.toolEnergy.wooden} with a Wooden one, down to ${B.skills.toolEnergy.necronium} with a Necronium one, hit or miss.`,
          `First, you and the monster each roll a d${B.combat.initiativeDie}. You add your Combat level, it adds its initiative, and the higher goes first. On a tie, you do.`,
          `Your chance to hit is ${B.combat.baseHit}%, plus your Combat level and your Sword's bonus, minus the monster's defense. Its chance is ${B.combat.baseHit}%, plus its offense, minus your Combat level. It's never under ${B.combat.lowestHit}% or over ${B.combat.highestHit}%.`,
          `A Sword does 1 to ${B.combat.swordDie} damage, plus its bonus: ${B.combat.damageBonus.stone} for a Stone one, up to ${B.combat.damageBonus.necronium} for a Necronium one.`,
          `Armor takes damage off every hit: ${B.combat.armor.wooden} for Wooden, up to ${B.combat.armor.necronium} for Necronium. A hit always does at least ${B.combat.leastDamage}. Make armor at your workbench.`,
          "Auto attacks for you until the fight ends, your energy runs out or your Sword breaks. It doesn't stop when your health is low, so it can lose.",
          "Running away always works and costs nothing. Going to another page is running away too. The next fight starts fresh. If you close the game, the fight waits for you.",
          `Lose and you're sent home to sleep, with ${B.combat.lostHealth} health and ${B.combat.lostEnergy} energy. You never lose Peachies or items.`,
        ],
      },
    ],
  },
  {
    id: "farming",
    title: "Growing crops",
    about: "Seeds, watering, harvests and plots",
    icon: fieldIcon("sprout"),
    sections: [
      {
        lines: [
          `Petunia sells this season's seeds for ${peachies(B.shops.seedPrice)}, and buys crops for ${peachies(B.shops.buys.petunia.strawberry)}.`,
          `Water a crop on ${B.farming.daysToRipen} different days and it's ripe the next morning. Missing a day doesn't hurt it.`,
          `Watering costs ${B.skills.toolEnergy.wooden} energy a crop with a Wooden can, down to ${B.skills.toolEnergy.necronium} with a Necronium one. Planting costs ${B.farming.plantEnergy} a seed. Harvesting needs a can too and costs ${B.farming.harvestEnergy} energy a crop.`,
          "The season only decides what you can plant. What's in the ground keeps growing until you harvest it, even in Winter.",
        ],
      },
      {
        title: "Abundant harvests",
        lines: [`Each harvest has a ${START}% chance at Farming level 1 with a Wooden Watering can to be abundant, plus 1% a level and more with a better can. One in three of those gives ${B.farming.abundantCrops} crops instead of 1.`],
      },
      { title: "Plots", lines: [`Plot 1 is free and has 10 slots. Plot 2 costs ${peachies(B.farming.secondPlotPrice)}, and each one after costs double the last.`] },
      { title: "What to plant when", lines: CROPS.map((c) => `${c.name}: ${months(c)}`) },
    ],
  },
  {
    id: "animals",
    title: "Cows, chickens and dogs",
    about: "Barns, coops, kennels and feeding",
    icon: menuIcon("barns"),
    sections: [
      {
        title: "Homes",
        lines: [
          `Walter builds them. Your first barn costs ${B.animals.firstBarnCost} Oak Wood, Stone and Peachies, your first coop ${B.animals.firstCoopCost} of each and your first kennel ${B.animals.firstKennelCost} of each.`,
          `Each holds ${B.animals.perBuilding} animals and has one trough. The next one of the same kind costs double.`,
          `Daisy sells cows for ${peachies(B.animals.cowPrice)}, chickens for ${peachies(B.animals.chickenPrice)} and Cavaliers for ${peachies(B.animals.cavalierPrice)}.`,
        ],
      },
      {
        title: "Milk and eggs",
        lines: [
          `Fill the trough with ${B.animals.troughFeed} Feed and ${B.animals.fillEnergy} energy, then sleep. Everyone in that barn, coop or kennel is fed for the new day.`,
          `Milking or gathering costs ${B.skills.toolEnergy.wooden} energy for each animal with a Wooden Milk pail, down to ${B.skills.toolEnergy.necronium} with a Necronium one, once a day. A fed one gives ${START}% of the time at Ranching level 1 with a Wooden Milk pail, plus 1% a level and more with a better pail. An unfed one never does.`,
          `Milk sells for ${peachies(B.shops.buys.daisy.milk)} and an egg for ${peachies(B.shops.buys.daisy.egg)}.`,
        ],
      },
      {
        title: "Dog adventures",
        lines: [`Once a day each dog can go on an adventure for the same energy as milking. You need a Milk pail. A fed dog brings back Oak Wood, Stone or Trout with the same chance as milk. An unfed one never does.`, `Each kennel has one trough. Fill it with ${B.animals.troughFeed} Feed and ${B.animals.fillEnergy} energy, then sleep, and every dog in that kennel is fed for the new day.`],
      },
    ],
  },
  {
    id: "skills",
    title: "Skills and levels",
    about: "How you get better",
    icon: skillPicture("mining"),
    sections: [
      {
        lines: [
          "There are six skills: Fishing, Mining, Foraging, Farming, Ranching and Combat.",
          `Every try earns ${B.skills.xpPerTry} XP, whether or not it works. Farming earns it by watering, Ranching from each animal, and Combat from each Attack.`,
          `Going up from level 1 takes ${B.skills.xpPerLevel} XP, from level 2 ${2 * B.skills.xpPerLevel}, and so on. Each level adds 1% to that skill's chance. Combat has no chance: for now its levels only count toward your own.`,
          `Every ${B.player.skillLevelsPerCharacterLevel} skill levels, added up, raise your own level: +${B.player.energyPerLevel} energy and +${B.player.healthPerLevel} health.`,
        ],
      },
    ],
  },
  {
    id: "blessings",
    title: "Monthly blessings",
    about: "What each real-life month changes",
    icon: gameIcon("blessing"),
    sections: [
      { lines: ["These follow the real calendar, not the farm's. The News Board always shows this month's."] },
      ...REAL_MONTHS.map((title, i) => ({ title, lines: [BLESSING_TEXT[(i + 1) as RealMonth] ?? "No blessing this month."] })),
    ],
  },
  {
    id: "town",
    title: "Who's who in Peachyville",
    about: "Where to go for what",
    icon: menuIcon("peachyville"),
    sections: [
      {
        lines: [
          "Off the Hook: Gill Netter buys fish and has Fishing poles.",
          "Rock Bottom: Rocky Rhodes buys stone and jewels and has Pickaxes.",
          "Seed You Later: Petunia Potts buys crops, sells seeds and has Watering cans.",
          "Bone to Pick: Marnie Trinkett buys monster keepsakes and has Swords.",
          "All Together Now: Bonnie Fyde runs the weekly town goal.",
          "Nailed It: Walter Wall builds barns, coops, kennels, smelters, creameries, your workbench, your kitchen, your aquarium and your bonfire, buys wood and woodland finds, and has Axes.",
          "The Moo-tique: Daisy Grazer sells animals, Feed and Milk pails, and buys milk, eggs, Mayonnaise and Cheese.",
          "The Lucky Peach: Lola Stakes runs the casino.",
          "Join the Club: Buddy Upp looks after the guilds.",
          "Shelf Help: Paige Turner. You're here!",
        ],
      },
    ],
  },
  {
    id: "community",
    title: "The town goal and medals",
    about: "Giving together at All Together Now",
    icon: menuIcon("community-center"),
    sections: [
      {
        lines: [
          `Each week the whole town works toward one goal: Oak Wood, then Stone. The first goals are ${B.community.firstGoal} of each, and every time round they grow by half.`,
          "If the goal is met, the three who gave the most get a Gold, Silver or Bronze medal in the mail. Take it from your Mailbox.",
          "Miss a goal and it starts over from the beginning. Weeks run Monday to Sunday.",
        ],
      },
    ],
  },
  {
    id: "jobs",
    title: "Jobs and hearts",
    about: "Helping out from the News Board",
    icon: gameIcon("heart-full"),
    sections: [
      {
        title: "Jobs",
        lines: [
          `Each morning the News Board fills up to ${B.jobs.onBoard} jobs. Each is someone in town asking for ${B.jobs.quantity} Oak Wood or Stone.`,
          `A job pays ${B.jobs.bonusPercent}% more than a shop does: ${peachies(jobPrice(B.shops.buys.walter["oak-wood"]))} for wood and ${peachies(jobPrice(B.shops.buys.rocky.stone))} for Stone.`,
          `Handing one over takes ${B.jobs.energy} energy.`,
          `A job stays up for ${B.jobs.lastsDays} days. Letting one go costs you nothing.`,
        ],
      },
      {
        title: "Hearts",
        lines: [
          `Finish a job and you gain ${heartsText(B.jobs.heartsPerJob)} of a heart with whoever asked, up to ${B.jobs.maxHearts} hearts each. You never lose them.`,
          "Someone with full hearts still asks and still pays. Hearts don't do anything else yet.",
          "See everyone's in Relationships, under You.",
        ],
      },
    ],
  },
  {
    id: "casino",
    title: "The casino",
    about: "Slots, Blackjack and Hay There at The Lucky Peach",
    icon: menuIcon("casino"),
    sections: [
      { lines: [`A spin or a hand costs ${peachies(B.casino.playGold)} and ${B.casino.playEnergy} energy. A win pays back ${peachies(B.casino.winGold)}.`] },
      { title: "Slots", lines: [`You win ${atLeast(B.casino.slotsWinFrom, 100)} of the time.`] },
      { title: "Blackjack", lines: [`Get closer to 21 than the dealer without going over. The dealer draws until ${B.casino.dealerStandsOn} or more.`] },
      {
        title: "Hay There",
        lines: [
          `Tap to flap the hen between the hay bales. A run is free but takes ${B.hayThere.energy} energy.`,
          `Every ${B.hayThere.balesPerGold} bales wins you a Peachy, however far you fly. Every ${B.hayThere.harderEvery} bales it gets a little faster and the gaps a little tighter.`,
        ],
      },
    ],
  },
  {
    id: "solitaire",
    title: "Solitaire",
    about: "A free card game that pays a little when you win",
    icon: menuIcon("solitaire"),
    sections: [
      {
        lines: [
          `It's in The Crossroads, under Miscellaneous. A game costs nothing, and every win pays ${peachies(balance.solitaire.winGold)}.`,
          "A win only pays with the internet: without it, or in Offline mode, you play just for fun.",
          "Each suit has its animal: dogs for hearts, hens for diamonds, pigs for clubs and cows for spades.",
          "Build columns down in turns of red and black, and each suit up from ace to king. Only a king can fill an empty column.",
          "The deck turns one card at a time, as often as you like, and you can undo as far back as you like.",
          "Drag a card where it goes, or tap it and then tap the place. Tap it twice to send it to its suit's pile.",
          "Every game dealt can be won, if you find the way. Hint shows you the next move of one that works.",
          "Once every card on the table is face up you've won, and the rest goes up by itself.",
          "An unfinished game waits for you on this phone.",
        ],
      },
    ],
  },
  {
    id: "guilds",
    title: "Guilds",
    about: "Playing together at Join the Club",
    icon: personIcon("buddy"),
    sections: [
      {
        lines: [
          `Start a guild for ${peachies(B.guilds.createPrice)}, or join one free with its code. You can be in as many as you like, and each holds up to ${B.guilds.maxMembers} players.`,
          "Members can see each other's profile, farm and Bag, Peachies included.",
          "Anyone in the guild can put things in the guild chest, and anyone can take them out.",
          "The guild master sees the code on the Guild tab, can change it, and can remove people. If they leave, the longest member takes over.",
        ],
      },
    ],
  },
];

/** The books on the shelf, with what isn't finished yet or without (MISC-18). */
export const booksFor = (beta: boolean): readonly Book[] =>
  beta ? BOOKS : BOOKS.map((b) => ({ ...b, ...b.plain, sections: b.sections.filter((s) => !s.beta) }));
