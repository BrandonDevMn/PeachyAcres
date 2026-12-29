import { COURSES } from "../golf/courses";
import { balance } from "@shared/balance";
import { ODDS, chanceOf, findsOf, harderBy } from "@shared/chance";
import { ELEMENTS, RUNES, runeFits, runeOf, spellInfo } from "@shared/magic";
import { hitChance, monsterStats } from "@shared/combat";
import { CROPS, WINTURR_ABOUT, cropsFor } from "@shared/crops";
import { DUNGEON, monsterHealth } from "@shared/delving";
import { FISH, FISH_BY_RARITY, FISH_SET_IDS, RARITIES, fishBiting } from "@shared/fish";
import { type ItemId, itemName } from "@shared/items";
import { jobPrice, peachies } from "@shared/money";
import { MONTH_NAMES } from "@shared/months";
import { NAME_MAX, NAME_MIN } from "@shared/names";
import { POND } from "@shared/ponds";
import { stageAt, stageName } from "@shared/stages";
import { TOOL_KINDS, type ToolKind, tierWord, toolInfo, toolsOf } from "@shared/tools";
import { TUNNEL } from "@shared/tunnels";
import type { DiceSkill, Month } from "@shared/types";
import { WOODLAND } from "@shared/woodlands";
import { BOSSES } from "@shared/bosses";
import { heartsText } from "../components/Hearts";
import { fieldIcon, gameIcon, itemIcon, menuIcon, personIcon, skillPicture } from "../icons";
import { gainText, months, runeLine, runeName } from "../itemInfo";
import { RARITY_NAME, oddsText, withA } from "../rarity";
import { TOOL_SHOP, fishOf, oneFish, goneAt, oneIn, shareOf } from "./items";
import { BUILDINGS, RECIPES } from "./recipes";
import { type Fact, type Part, type WikiPage, costText, num, upTo } from "./text";

// How to play, docs/design/library.md (LIB-9): one subject a page, every roll in order, every bonus and limit, and a
// worked example. Game terms only (LIB-10), and every number read from balance.ts (LIB-3). When a rule changes, change
// its page in the same commit.

const B = balance;
/** The die behind most rolls. */
const SIDES = 100;
const D100 = `d${SIDES}`;
const MONTHS: readonly Month[] = ["sprong", "soomer", "fumble", "winturr"];
const energyOf = (tier: keyof typeof B.skills.toolEnergy) => B.skills.toolEnergy[tier];
const plusOf = (itemId: ItemId) => toolInfo(itemId)!.bonus;
const FIREBOLT = spellInfo("firebolt-scroll")!;
/** SKILL-4, SKILL-10: level 1 with a Trusty tool. */
const START = chanceOf(1, B.skills.toolBonus);

const guide = (id: string, group: string, title: string, about: string, icon: string, parts: Part[], more: Partial<Pick<WikiPage, "facts" | "beta">> = {}): WikiPage => ({ id: `how:${id}`, section: "how", group, title, about, icon, facts: [], parts, ...more });

/** The sum every chance starts with, for a skill and its tool. A line with "- " in front is a bullet. */
const chanceSum = (skill: string, tool: string, perTier: number = B.skills.toolBonusPerTier): string[] => [`- ${B.skills.baseChance}% to start with`, `- +1% for each ${skill} level`, `- +${perTier}% for each tier your ${tool} is above Trusty`];

/** STAGE-6: what a stage takes off. */
const off = (stage: number) => harderBy(stageAt(stage));

const MINED = findsOf("mining");
const FORAGED = findsOf("foraging");
/** GATHER-5: the stage the mine's Coal is gone from. */
const COAL_GONE = stageName(goneAt("mining", "coal")!);

/** GATHER-5: the finds of the mine or the woods. */
const findsTable = (skill: DiceSkill): Part => ({
  title: "What a find brings",
  lines: [
    `Every find is one thing, whatever your tool. Which one is a draw of tickets, and every find gets its tickets by the same rule: one on the stage it opens, and one more a stage for ${B.gathering.climb} stages. Then it loses one a stage until it's gone. Its chance is its tickets out of everyone's.`,
    "The last one never fades: past the end, it's all there is. When you need more of an older one, go back a few stages.",
    "Your tool, level and runes don't change these chances: they only make finds more frequent.",
    "The list button beside the stage shows every stage you've reached and what's there.",
  ],
  table: {
    head: ["Item", "Opens at", "With", "Most", "Gone from"],
    rows: findsOf(skill).map(({ itemId, from }) => {
      const { least, most, at } = shareOf(skill, itemId);
      return [`[[item:${itemId}]]`, stageName(from), `${least}%`, `${most}%, stage ${stageName(at)}`, goneAt(skill, itemId) ? stageName(goneAt(skill, itemId)!) : "Never"];
    }),
  },
});

/** A gather's worked example: these levels, tools and stages are only examples. */
const example = (level: number, tool: ItemId, stage: number | null, skill: string) => {
  const cut = stage === null ? 0 : off(stage);
  const sum = chanceOf(level, plusOf(tool) - cut);
  return `${skill} level ${level} with [[item:${tool}|${withA(itemName(tool))}]]${stage === null ? "" : ` on stage ${stageName(stage)}`}: ${B.skills.baseChance} + ${level} + ${plusOf(tool)}${cut ? ` − ${cut}` : ""} = ${sum}%.`;
};
/** A skilled farmer, for an example. */
const SKILLED = 20;
const SKILLED_FRUIT = chanceOf(SKILLED, plusOf("diamond-watering-can"));
/** FARM-8: rolls in a season: every day but the ones it sprouts in and the first after. */
const FRUIT_DAYS = B.time.daysPerMonth - B.farming.daysToSprout - 1;
/** The chance of a bite in the skilled example: Fishing level 12 and a pole of the fifth tier. */
const SKILLED_CAST = chanceOf(12, plusOf("gold-fishing-pole"));

const FIRST_DAYS = "Your first days";
const AROUND = "Getting around";
const FISHING = "Fishing";
const GATHERING = "Mining and foraging";
const FARMING = "Farming";
const ANIMALS = "Animals";
const MAKING = "Making things";
const FIGHTING = "Fighting";
const TOWN = "Town";
const GAMES = "Games";
/** LIB-9: in this order. */
export const GUIDE_GROUPS = [FIRST_DAYS, AROUND, FISHING, GATHERING, FARMING, ANIMALS, MAKING, FIGHTING, TOWN, GAMES] as const;

const costOf = (id: (typeof BUILDINGS)[number]["id"]) => costText(BUILDINGS.find((b) => b.id === id)!.cost);
const recipesAt = (at: (typeof RECIPES)[number]["at"], only: (id: ItemId) => boolean = () => true): Part => ({
  title: "Recipes",
  table: { head: ["Makes", "From"], rows: RECIPES.filter((r) => r.at === at && only(r.makes)).map((r) => [`[[item:${r.makes}]]`, costText(r.needs)]) },
});

const TOOL_NAMES: Record<ToolKind, string> = { "fishing-pole": "Fishing pole", pickaxe: "Pickaxe", axe: "Axe", "watering-can": "Watering can", sword: "Sword", "milk-pail": "Milk pail", armor: "Armor" };
const TIERS = toolsOf("pickaxe");
/** SKILL-3: XP from level 1 to this one. */
const xpTo = (level: number) => (B.skills.xpPerLevel * level * (level - 1)) / 2;
const LEVELS_SHOWN = [2, 3, 5, 10, 20, 30, 50];
const STAGES_SHOWN = [1, 3, 6, 11, 21, 31, 41, 51, 61, 71, 81];
const BIG_STEPS = B.misc.lifeSteps.filter((x) => x > 0).join(" or ");
const COMBAT_SHOWN = [1, 5, 10, 20];
const DEPTHS_SHOWN = [1, 5, 10, 20, 30, 50, 75, 100];
const YOU_SHOWN = [1, 2, 3, 5, 10];

/** The goal in each of the first rounds (COMM-1). */
const goals = Array.from({ length: 5 }).reduce<number[]>((g) => [...g, g.length ? Math.ceil(g.at(-1)! * B.community.loopGrowth) : B.community.firstGoal], []);
const plots = Array.from({ length: 5 }, (_, i) => [`Plot ${i + 2}`, peachies(B.farming.secondPlotPrice * 2 ** i)]);
const AT_LOLAS = { facts: [{ label: "Where", value: "[[place:lola]]" }] };
const slotsWin = (SIDES - B.casino.slotsWinFrom + 1) / SIDES;
const hardest = B.hayThere.hardestAfter * B.hayThere.harderEvery;

export const GUIDES: readonly WikiPage[] = [
  // ---- Your first days
  guide("start", FIRST_DAYS, "Getting started", "What to do on your first day", menuIcon("your-page"), [
    {
      lines: [
        "You start with a farm, an empty Bag and no Peachies. Everything you need first is free.",
        "Visit the shops in town: each gives you its Trusty tool free. Then fish, mine or forage until you run out of energy, sell what you find, and sleep. That's a day.",
      ],
    },
    { title: "Your free tools", rows: (Object.keys(TOOL_SHOP) as ToolKind[]).map((kind) => ({ id: `item:${kind}`, note: `from ${TOOL_SHOP[kind]!.charAt(0).toUpperCase()}${TOOL_SHOP[kind]!.slice(1)}` })) },
    { title: "What to look at next", lines: [`[[item:strawberry-seeds|Seeds]] cost ${peachies(B.shops.seedPrice)} and a crop sells for ${peachies(B.shops.buys.petunia.strawberry)}: see [[how:farming]]. A [[place:workbench]] makes better tools. [[place:walter]] shows everything Walter can build.`] },
    { title: "Todos", lines: ["[[place:todos]] is where the game opens. It lists what there is to do, and most of it takes one tap. Handle all does every one-tap job your energy, Feed and tools can cover."] },
  ]),
  guide("energy", FIRST_DAYS, "Energy and health", "What uses them and what fills them", "/icons/stat-energy.png", [
    { lines: [`You start with ${num(B.player.startEnergy)} energy and ${B.player.startHealth} health. Each level of your own adds ${B.player.energyPerLevel} energy and ${B.player.healthPerLevel} health: see [[how:skills]].`, "Sleeping fills both. [[how:cooking|Food]] gives some back during the day."] },
    {
      title: "What costs energy",
      table: {
        head: ["What", "Energy"],
        rows: [
          ["One use of a tool", `${energyOf("wooden")} to ${energyOf("necronium")}, by its [[how:tools|tier]]`],
          ["[[how:farming|Planting or watering]] a crop", `${B.skills.waterEnergy.wooden} to ${B.skills.waterEnergy.necronium}, by the can's tier`],
          ["Filling a [[how:animals|trough]]", num(B.animals.fillEnergy)],
          ["[[how:crafting|Crafting]]", num(B.crafting.energy)],
          ["[[how:cooking|Cooking]]", num(B.kitchen.energy)],
          ["Loading a [[how:smelting|smelter]], [[how:creamery|creamery]] or [[how:alchemy|alchemy stand]], or emptying one", num(B.smelting.loadEnergy)],
          ["[[how:magic|Making a scroll or enchanting]]", num(B.magic.energy)],
          ["Casting [[item:firebolt-scroll|Firebolt]]", num(FIREBOLT.energy)],
          ["Starting a [[how:fighting|fight]]", num(B.delving.startEnergy)],
          ["Finishing a [[how:jobs|job]]", num(B.jobs.energy)],
          ["A game of [[how:slots]] or [[how:blackjack]]", num(B.casino.playEnergy)],
          ["A run of [[how:hay-there]]", num(B.hayThere.energy)],
        ],
      },
    },
    { title: "Free", lines: ["Selling, buying, building, eating, giving to the town goal, running from a fight, and Solitaire cost no energy."] },
    { title: "When you run out", lines: ["Tap something you're too tired for, and you can eat something from your Bag right there, or go to sleep. Health only matters in a fight."] },
  ]),
  guide("sleep", FIRST_DAYS, "Sleep and days", "How time moves", menuIcon("sleep"), [
    {
      lines: [
        "Time only moves when you sleep. Leave the farm for a week and it's still the same day when you come back.",
        "You can sleep whenever you like, as often as you like, except in a battle. It costs you nothing but the rest of the day.",
      ],
    },
    {
      title: "What a night does",
      lines: [
        "Your energy and health fill all the way up.",
        `It's ${B.time.daysPerSleep} day later. Each season has ${B.time.daysPerMonth} days, and after Winter comes Spring of the next year.`,
        "Plants you watered may give a fruit when you water them again. See [[how:harvest]].",
        "Animals and dogs in a home with a full trough are fed for the new day, and the trough is empty again. See [[how:animals]].",
        "Smelters, creameries and alchemy stands you loaded are ready.",
        "The News Board fills up with new jobs.",
      ],
    },
  ]),
  guide("seasons", FIRST_DAYS, "The seasons", "What each one brings", menuIcon("calendar"), [
    {
      lines: [
        `Each season lasts ${B.time.daysPerMonth} days, and a year is four seasons: Spring, Summer, Fall and Winter. They're your farm's own and only move when you sleep.`,
        "The season decides two things: what you can plant, and which fish are in the pond besides the Core ones. Mining, foraging and everything else are the same all year.",
        "Every plant dies when its season ends, and nothing grows in Winter. Seeds and crops in your Bag keep.",
      ],
    },
    ...MONTHS.map((m) => ({
      title: MONTH_NAMES[m],
      lines: [
        cropsFor(m).length ? `Plant: ${cropsFor(m).map((c) => `[[item:${c.id}|${c.name}]]`).join(", ")}.` : `Plant: nothing. ${WINTURR_ABOUT}`,
        `In the pond: the ${MONTH_NAMES[m]} set, with the Mythic ${fishOf(m, "mythic")}. See [[how:fish-rarity]].`,
      ],
    })),
  ]),
  guide("skills", FIRST_DAYS, "Skills and levels", "XP, skill levels and your own level", skillPicture("mining"), [
    {
      lines: [
        "There are six skills: Fishing, Mining, Foraging, Farming, Ranching and Combat. Everyone starts each at level 1.",
        `Every try earns ${B.skills.xpPerTry} XP, whether or not it works: each cast, swing and forage, each animal you milk or gather from, each dog you send, and each attack. A hit you take in Armor earns ${B.skills.xpPerTry} Combat XP too. Watering takes a tenth of the energy, so each crop earns ${B.skills.xpPerWatering}. A Wisdom rune multiplies it: see [[how:magic]]. Planting, crafting and cooking earn none.`,
      ],
    },
    {
      title: "Going up a level",
      lines: [`From any level to the next takes that level × ${B.skills.xpPerLevel} XP. There's no top level.`],
      table: { head: ["Level", "XP from the one before", "XP in all"], rows: LEVELS_SHOWN.map((l) => [num(l), num((l - 1) * B.skills.xpPerLevel), num(xpTo(l))]) },
    },
    {
      title: "What a level does",
      lines: [
        "Fishing, Mining and Foraging: +1% chance of finding something, each level.",
        "Farming: +1% chance of a [[how:harvest|fruit]] from each plant.",
        "Ranching: +1% chance of [[how:animals|milk and eggs]] and [[how:dogs|dog finds]].",
        "Combat: +1% to hit, 1% less chance of being hit, and +1 on your roll for who goes first. See [[how:fighting]].",
        `No chance goes above ${B.skills.maxChance}%.`,
      ],
    },
    {
      title: "Your own level",
      lines: [
        `Add up all six skill levels. Your own level is that sum divided by ${B.player.skillLevelsPerCharacterLevel}, rounded down, plus 1.`,
        `Each one above the first gives you ${B.player.energyPerLevel} more energy and ${B.player.healthPerLevel} more health. They fill the next time you sleep.`,
      ],
      table: {
        head: ["Level", "Skill levels in all", "Energy", "Health"],
        rows: YOU_SHOWN.map((l) => [num(l), num(l === 1 ? 6 : (l - 1) * B.player.skillLevelsPerCharacterLevel), num(B.player.startEnergy + (l - 1) * B.player.energyPerLevel), num(B.player.startHealth + (l - 1) * B.player.healthPerLevel)]),
      },
    },
  ]),
  guide("dice", FIRST_DAYS, "How a roll works", "Dice, chances and percentages", menuIcon("dice"), [
    {
      title: "What the words on buttons mean",
      lines: ["Buttons say how good your chance is in words, with a circle. The Math button at the top of the page has the exact number."],
      table: { head: ["Chance", "Words", "Circle"], rows: ODDS.map((o, i) => [`${o.from}% to ${i ? ODDS[i - 1]!.from - 1 : SIDES}%`, o.words, `${o.light[0]!.toUpperCase()}${o.light.slice(1)}`]) },
    },
    {
      lines: [
        `A d followed by a number is a die with that many sides. A d${B.combat.swordDie} lands on 1 to ${B.combat.swordDie}, each as likely as the others.`,
        `Anything with a chance in percent rolls a ${D100}: 1 to ${SIDES}. With a ${START}% chance, ${START} of the ${SIDES} numbers work and ${SIDES - START} don't.`,
        `Bonuses add up. A ${START}% chance with +${B.skills.toolBonusPerTier}% is ${START + B.skills.toolBonusPerTier}%, not ${START}% and a bit.`,
        "Every roll starts fresh. Ten misses in a row don't make the next one likelier to work, and nothing is ever due.",
      ],
    },
    {
      title: "What luck looks like",
      lines: [
        `At ${START}%, three misses in a row happen about ${upTo(((SIDES - START) / SIDES) ** 3 * SIDES, 0)}% of the time. That's not a broken tool, just dice.`,
        `Something that happens 1 time in ${SIDES} isn't sure to happen in ${SIDES} tries: you'd see it at least once about ${upTo((1 - (1 - 1 / SIDES) ** SIDES) * SIDES, 0)}% of the time.`,
      ],
    },
    { title: "Your own numbers", lines: ["The Math button beside Library, wherever you roll, shows your chance right now: your level, your tool and its rune, the month's blessing and the stage, each on a line of its own."] },
    {
      title: "Every roll in the game",
      lines: [
        "[[how:fishing|A bite, and which fish]], [[how:mining|a find in the mine]], [[how:foraging|a find in the woods]], [[how:harvest|a plant's fruit]], [[how:animals|milk and eggs]], [[how:dogs|what a dog brings]], [[how:fighting|every hit in a fight]] and [[how:slots|the slots]].",
        "Crafting, cooking, smelting, brewing, enchanting and everything you buy or build always work.",
      ],
    },
  ]),
  guide("tools", FIRST_DAYS, "Tools and their tiers", "Energy, bonuses and how long they last", itemIcon("diamond-pickaxe"), [
    {
      lines: [
        "There are six tools, each in ten tiers from Trusty to Necronium, and Armor from Stone up. A better one costs less energy and works more often.",
        "A Trusty tool never wears out. The others last longer the better they are.",
        "The first one you get of each kind is put in use for you. You can own as many as you like, and pick which one to use. Your Bag and the page where you use it both let you switch, free.",
      ],
    },
    {
      title: "The tiers",
      lines: [`The same for every tool, but a Fishing pole's, a Watering can's and a Milk pail's bonus is smaller, and a Watering can takes ${B.skills.waterEnergy.wooden} to ${B.skills.waterEnergy.necronium} energy a crop and lasts ${B.skills.wateringCanLasts} times as many uses. The bonus goes to the chance that tool helps with. Those three get ${B.skills.gentlerBonusPerTier}% a tier. A Sword's bonus is to hit, and Armor has neither energy nor a bonus.`],
      table: { head: ["Tier", "Energy", "Bonus", "Uses"], rows: TIERS.map((t) => [tierWord(t.tier), num(t.energyPerGo), `+${t.bonus}%`, t.lasting ? "No end" : num(t.durability)]) },
    },
    {
      title: "Wearing out",
      lines: [
        "A Trusty tool never does. With any other, every try takes one use, whether or not it works. Planting, watering, milking and sending dogs take one for each crop, animal or dog. Armor loses one for each hit you take, none for a miss.",
        "After its last use, which still counts in full, a tool breaks and is gone. Nothing takes its place by itself: pick another.",
      ],
    },
    {
      title: "Where they come from",
      lines: [
        "Trusty: free from a shop, one of each. If you haven't got it, it's there for you. You can't enchant, sell, throw away or give away a Trusty tool.",
        `Iron: the same shops sell a [[item:iron-fishing-pole|Fishing pole]], [[item:iron-pickaxe|Pickaxe]], [[item:iron-axe|Axe]] and [[item:iron-watering-can|Watering can]] for ${peachies(B.shops.toolPrices.iron)}, and a [[item:iron-sword|Sword]] and [[item:iron-milk-pail|Milk pail]] for ${peachies(B.shops.smallToolPrices.iron)}. [[person:marnie]] has [[item:iron-armor|Iron Armor]] for ${peachies(B.shops.armorPrice.iron)}.`,
        "Every other tier you make at your [[place:workbench]]. See [[how:crafting]].",
      ],
      rows: (Object.keys(TOOL_SHOP) as ToolKind[]).map((kind) => ({ id: `item:${kind}`, note: `from ${TOOL_SHOP[kind]!.charAt(0).toUpperCase()}${TOOL_SHOP[kind]!.slice(1)}` })),
    },
  ]),
  guide("auto", AROUND, "Auto", "Going again and again by itself", menuIcon("updater"), [
    {
      lines: [
        "Fishing, mining, foraging and fights have an Auto button. Tap it and one go starts after another, just as if you kept tapping. The odds, the energy, the wear on your tool and the XP are all the same: it only saves your thumb.",
        "Tap it again to stop. The go under way finishes first.",
      ],
    },
    {
      title: "When it stops by itself",
      lines: [
        "- You don't have the energy for another go",
        "- Your tool breaks",
        "- You find what takes you to one of [[how:bosses|the mine's bosses]]",
        "- You catch a fish you've never had: it goes in your [[place:fishe-dex]]",
        "- You go to another page",
        "In a [[how:fighting|fight]] it stops when the fight ends, your energy runs out or your Sword breaks. It doesn't watch your health, so it can lose.",
        "It doesn't stop for a rare fish, but leaves an Epic, Legendary or Mythic one up longer. It's always off when a page opens.",
      ],
    },
  ]),
  guide("crossroads", AROUND, "The Crossroads", "The menu that goes everywhere", menuIcon("crossroads"), [
    {
      lines: [
        "The button in the middle of the bar at the bottom opens it, from any page. Tap a picture and you're there. Tap the button again, or the page behind, to close it.",
        "The bar itself always shows your level, energy, health, Peachies and the date.",
      ],
    },
    {
      title: "What's in it",
      lines: [
        "- Recent: the last four places you opened",
        "- You: [[place:todos]], your [[how:bag|Bag]], [[place:fishe-dex]], [[place:profile]] and [[place:relationships]]",
        "- Activities: [[place:pond|Fishing]], [[place:tunnel|Mining]] and [[place:woodland|Foraging]]",
        "- Your farm: your farm, [[place:plots]], Sleep, [[place:mailbox|Mail]] and [[place:calendar]], and each building once Walter has built it",
        "- Town: every shop, and [[place:news|the News Board]]",
        "- Miscellaneous: [[how:dice-and-life|Dice and the Life Counter]], [[how:solitaire]], [[how:settings|Settings, Updater and Share]]",
      ],
    },
    { title: "Finding a place", lines: ["The search button at the top finds a place by its name, or by what it is: fish finds both Fishing and [[place:gill]]."] },
  ]),
  guide("bag", AROUND, "Your Bag", "Carrying, sorting, using and throwing away", menuIcon("inventory"), [
    { lines: ["It holds as much as you like. Your Peachies aren't in it: they're in the bar at the bottom."] },
    {
      title: "Finding things",
      lines: [
        "- The chips on top show one kind at a time. All shows everything again.",
        "- Sell shows only what someone buys. Then pick a shopkeeper to see what's for them.",
        "- With more than a few things in it you can search by name, kind, tier or rarity.",
        "- Sort by kind, name, how many, price, or a fish's rarity. A fish's dot is its rarity's color.",
        "- Switch between pictures and a list.",
      ],
    },
    {
      title: "An item's card",
      lines: [
        "Tap an item for its card. A tab is only there when it has something to say:",
        "- About: what it does, where it's from and who buys it",
        "- Yours: each of your tools of that kind and tier, with its uses left",
        "- Compare: a tool beside the one you're using, better and worse",
        "- Used in: what it makes, and how much of everything you have",
      ],
    },
    {
      title: "What you can do",
      lines: [
        "- Sell, at the shop's price, wherever you are. It sells at once, without asking, but for a tool, which asks first. See [[how:selling]].",
        "- Eat or drink. See [[how:cooking]].",
        "- Use a tool, which puts it in use in place of the one before.",
        "- Throw away anything but Trusty tools, Peachies and [[item:medals|medals]]. It asks first, and you get nothing back.",
        "In a battle you can't eat from your Bag, switch or sell tools there, or throw things away. The battle has its own buttons.",
      ],
    },
  ]),
  guide("all-buttons", AROUND, "The \"all\" buttons", "Doing the whole farm in one tap", fieldIcon("sprout"), [
    {
      lines: [
        "Farm pages have buttons that do everything at once. They cost exactly what doing each by hand would, roll the same dice and earn the same XP. The button says how many it will do and what it takes.",
        "When you can't cover them all, it does as many as it can, starting with your first plot or building.",
      ],
    },
    {
      title: "What each one needs",
      table: {
        head: ["Button", "Stops when you run out of"],
        rows: [
          ["Plant all", "Seeds of the crop you pick, energy, your Watering can's uses, or empty slots"],
          ["Water all", "Energy, or your Watering can's uses"],
          ["Milk all, Gather all", "Energy, or your Milk pail's uses"],
          ["Send all", "Energy, or your Milk pail's uses"],
          ["Fill all troughs", "Feed, or energy"],
          ["Load all", "What the recipe you pick takes, or energy"],
          ["Take all", "Energy"],
        ],
      },
    },
    {
      lines: [
        "Plant all and Load all ask what you want first. The rest start on one tap.",
        "Milk all, Gather all and Send all include animals that weren't fed. They cost the same and give nothing, so look at the troughs first.",
        "Handle all, on [[place:todos]], does all the one-tap ones for you.",
      ],
    },
  ]),
  guide("blessings", FIRST_DAYS, "Monthly blessings", "What each real-life month changes", gameIcon("blessing"), [
    {
      lines: ["These follow the real calendar, not your farm's, and are the same for everyone. [[place:news|The News Board]] shows this month's. The points add to your chance before the roll.", "A month starts at midnight UTC on its first day. Across the Americas that's still the afternoon or evening of the day before.", "When January or February ends, any energy or health above your usual maximum goes with it."],
      table: {
        head: ["Month", "Blessing"],
        rows: [
          ["January", `Your most energy is a tenth higher: ${num(B.player.startEnergy + B.player.startEnergy / B.blessings.maxDivisor)} instead of ${num(B.player.startEnergy)} at level 1.`],
          ["February", `Your most health is a tenth higher: ${B.player.startHealth + B.player.startHealth / B.blessings.maxDivisor} instead of ${B.player.startHealth} at level 1.`],
          ["March", `+${B.blessings.findBonus}% chance when you [[how:fishing|fish]].`],
          ["April", `+${B.blessings.findBonus}% chance when you [[how:foraging|forage]].`],
          ["May", `+${B.blessings.findBonus}% chance when you [[how:mining|mine]].`],
          ["June to October", "None."],
          ["November", `A seed you plant starts with ${B.blessings.novemberWateredDays} watered day already counted. See [[how:farming]].`],
          ["December", `+${B.blessings.decemberRanchingBonus}% chance of [[how:animals|milk and eggs]] and [[how:dogs|dog finds]].`],
        ],
      },
    },
  ]),
  guide("settings", AROUND, "Settings and offline", "Every switch, updates, and no internet", menuIcon("settings"), [
    {
      title: "The switches",
      lines: ["They're for the phone you're on, whichever farmer is playing."],
      table: {
        head: ["Switch", "What it does", "To start"],
        rows: [
          ["Keep the screen awake", "Your phone doesn't dim or lock while the game is open. It uses more battery.", "On"],
          ["Layout", "Auto follows your screen: tall on a phone held upright, wide on a computer or a screen turned sideways. Vertical and Horizontal always stay that way. Full-screen games are always vertical.", "Auto"],
          ["Reduce motion", "Short fades instead of slides, and quicker goes and nights.", "Off"],
          ["Sounds", "When you fish, mine, forage, swing a Sword or roll dice.", "Off"],
          ["Music", "A farm tune in the background.", "Off"],
          ["Beta features", "Shows things that aren't finished yet.", "Off"],
          ["Offline mode", "Only what works without the internet.", "Off"],
        ],
      },
    },
    { lines: ["With your phone on silent, the game is silent too.", "Switch farmer, Log out and Delete this farmer are at the end: see [[how:farmers]]."] },
    { title: "Without the internet", lines: ["Your farm needs the internet. [[how:solitaire]], [[how:dice-and-life|Dice and the Life Counter]] and this library don't: with no connection the game offers you those.", "Offline mode keeps you to them on purpose, until you tap Go online. Nothing happens on your farm meanwhile."] },
    { id: "updater", title: "Updater and Share", lines: ["Both are in [[how:crossroads]], under Miscellaneous. Updater says when your game was last updated, and gets the newest version if there is one.", "Share sends a friend the link to the game. It says nothing about you or your farm."] },
  ]),
  guide("clothes", AROUND, "Clothes and colors", "Dressing your farmer", personIcon("taylor"), [
    {
      title: "Getting them",
      lines: [
        "Everyone starts with a [[item:plaid-shirt]], [[item:overalls]] and [[item:boots]].",
        `[[person:taylor]] sells the rest at [[place:taylor]], every piece for ${peachies(B.shops.clothesPrice)}. You can buy one you already have, to give away: see [[how:guilds]].`,
        "Clothes come in sets. Everything there is now is in the Core set, on sale all year.",
      ],
    },
    {
      title: "Wearing them",
      lines: [
        "In your [[place:profile]], Wardrobe has the clothes you own. Tap one to try it on, pick any color under it, then Save. Colors are free, and each piece remembers its own.",
        "Ribbons, buttons and buckles keep their color. A piece you give away arrives in the color it's sold in.",
        "Avatar has your skin, eyes, hair and beard. None of it changes how you play.",
      ],
    },
  ]),
  guide("farmers", AROUND, "Your farmers", "Names, looks, switching and deleting", menuIcon("switch-farmer"), [
    {
      title: "Names and looks",
      lines: [
        "Tap the pencil by your name in [[place:profile]], or by your farm's name or picture on the Farm page. How you look is under Avatar and Wardrobe there: see [[how:clothes]]. It's all free, and you can change it as often as you like.",
        `A name is ${NAME_MIN} to ${NAME_MAX} characters: letters, numbers, spaces, - and '. No two farmers can share one, and no two farms. Don't use your real name.`,
        "Your farm's picture is only for looks.",
      ],
    },
    { title: "More than one", lines: [`You can have up to ${B.account.maxFarmers} farmers, each with their own farm, Bag and Peachies. Switch or start a new one with Switch farmer, in Settings. They can join the same [[how:guilds|guild]] and share its chest.`] },
    { title: "Logging out", lines: ["Log out, in Settings, keeps your farm safe. You need your Peachy Acres passkey to come back in. Without it, nobody can get your farm back for you."] },
    { title: "Deleting one", lines: ["Delete this farmer, in Settings, erases them, their farm and everything they have, for good. Your other farmers stay. They leave their guilds, and what they put in a chest stays there, unless they were the last member."] },
  ]),

  // ---- Fishing
  guide(
    "fishing",
    FISHING,
    "How fishing works",
    "Every roll in a cast",
    menuIcon("fishing"),
    [
      { lines: ["A cast rolls up to three times: whether something bites, which rarity it is, and which fish."] },
      {
        title: "First: does something bite?",
        lines: [
          `A ${D100} against your chance. It's the sum of:`,
          ...chanceSum("Fishing", "Fishing pole", B.skills.gentlerBonusPerTier),
          `- +${B.blessings.findBonus}% in March, from the [[how:blessings|blessing]]`,
          `It never goes above ${B.skills.maxChance}%. Fishing has no stages, so nothing ever makes it harder.`,
        ],
      },
      { title: "For example", lines: [example(1, "fishing-pole", null, "Fishing"), example(12, "gold-fishing-pole", null, "Fishing")] },
      {
        title: "Second: which rarity?",
        lines: ["These odds are the same for everyone, always. No level, tier, rune or blessing changes them, and bad luck doesn't build up to anything."],
        table: { head: ["Rarity", "Of catches", "Sells for"], rows: RARITIES.map((r) => [RARITY_NAME[r], oddsText(r), peachies(B.shops.buys.gill[FISH_BY_RARITY[r][0]!])]) },
      },
      { title: "Third: which fish?", lines: [`Every fish of that rarity in the pond is as likely as the others: the Core ones and this season's. [[how:fish-rarity]] lists them all.`, "A catch is always exactly 1 fish."] },
      {
        title: "What a cast costs",
        lines: [
          `${energyOf("wooden")} energy with a Trusty pole, down to ${energyOf("necronium")} with a Necronium one, and one use of the pole, unless it's Trusty. You pay whether or not something bites, and earn ${B.skills.xpPerTry} Fishing XP either way.`,
        ],
      },
      {
        title: "How often in casts, not catches",
        lines: ["The odds above are for each catch. A cast has to bite first, so for each cast multiply the two: your chance × the rarity's."],
        table: {
          head: ["Rarity", `At ${START}%`, `At ${SKILLED_CAST}%`],
          rows: RARITIES.map((r) => [RARITY_NAME[r], ...[START, SKILLED_CAST].map((c) => `${upTo((c * B.fishing.rarityOdds[r]) / SIDES, 2)}%, ${oneIn((c * B.fishing.rarityOdds[r]) / SIDES)}`)]),
        },
      },
      { title: "The card", lines: ["[[how:auto|Auto]] casts for you. A catch comes up face down, glowing in its rarity's color, and turns itself over. With Auto on, an Epic, Legendary or Mythic fish stays up longer before the next cast."] },
      {
        id: "fishe-dex",
        title: "The Fishe-dex",
        lines: [
          `Your [[place:fishe-dex]] has a place for all ${FISH.length} fish. The first time you have one, it's filled in for good: selling, cooking or giving the fish away changes nothing.`,
          "Each has a number: Core first, then Spring, Summer, Fall and Winter, and from Common to Mythic in each.",
          "A fish counts however you got it: caught, taken from your [[how:guilds|guild's]] chest, sent by a guildmate, or brought home by a [[how:dogs|dog]].",
        ],
      },
    ],
    { facts: [{ label: "Where", value: "[[place:pond]]" }, { label: "Needs", value: "[[item:fishing-pole|A Fishing pole]]" }, { label: "At level 1", value: `${START}% of casts` }] },
  ),
  guide("fish-rarity", FISHING, "Rarities and fish sets", "All the fish, when they bite and how rare they are", itemIcon("aurora-ray"), [
    {
      lines: [
        `There are ${FISH.length} fish in ${FISH_SET_IDS.length} sets. Core fish are in the pond all year. Each season has its own set, which leaves when the season does and comes back next year.`,
        "So the pond always holds two sets: Core and the season's.",
      ],
    },
    {
      title: "How rare one fish is",
      lines: ["A rarity's odds, shared by every fish of it in the pond:"],
      table: { head: ["Rarity", "Of catches", "In the pond", "One fish"], rows: RARITIES.map((r) => [RARITY_NAME[r], oddsText(r), num(fishBiting(r, "sprong").length), `${upTo(oneFish(r), 3)}%, ${oneIn(oneFish(r))}`]) },
    },
    ...FISH_SET_IDS.map((set) => ({
      title: set === "core" ? "Core, all year" : MONTH_NAMES[set],
      table: { head: ["Rarity", "Fish"], rows: RARITIES.map((r) => [RARITY_NAME[r], fishOf(set, r)]) },
    })),
  ]),

  // ---- Mining and foraging
  guide(
    "mining",
    GATHERING,
    "How mining works",
    "Every roll in a swing",
    menuIcon("mining"),
    [
      { lines: ["A swing rolls once to see if you find anything. If you do, a second roll picks what it is."] },
      {
        title: "Do you find something?",
        lines: [
          `A ${D100} against your chance. It's the sum of:`,
          ...chanceSum("Mining", "Pickaxe"),
          `- +${B.blessings.findBonus}% in May, from the [[how:blessings|blessing]]`,
          `- −${B.stages.harderBy}% for every ${B.stages.harderEvery} [[how:stages|stages]] you've gone down`,
          `It never goes below ${B.stages.lowestChance}% or above ${B.skills.maxChance}%. The stage comes off before the ${B.skills.maxChance}% limit, so points past it still help deep down.`,
        ],
      },
      { title: "For example", lines: [example(1, "pickaxe", 1, "Mining"), example(12, "gold-pickaxe", 31, "Mining")] },
      findsTable("mining"),
      {
        title: "What a swing costs",
        lines: [`${energyOf("wooden")} energy with a Trusty Pickaxe, down to ${energyOf("necronium")} with a Necronium one, and one use of the Pickaxe, unless it's Trusty. You pay whether or not you find anything, and earn ${B.skills.xpPerTry} Mining XP either way.`],
      },
      { title: "Going deeper", lines: ["[[how:auto|Auto]] swings for you. [[how:stages]] says how you move on, and [[how:bosses]] who's in the way."] },
    ],
    { facts: [{ label: "Where", value: "[[place:tunnel]]" }, { label: "Needs", value: "[[item:pickaxe|A Pickaxe]]" }, { label: "At level 1", value: `${START}% of swings` }] },
  ),
  guide(
    "foraging",
    GATHERING,
    "How foraging works",
    "Every roll in a go",
    menuIcon("foraging"),
    [
      { lines: ["A go rolls once to see if you find anything. If you do, a second roll picks what it is."] },
      {
        title: "Do you find something?",
        lines: [
          `A ${D100} against your chance. It's the sum of:`,
          ...chanceSum("Foraging", "Axe"),
          `- +${B.blessings.findBonus}% in April, from the [[how:blessings|blessing]]`,
          `- −${B.stages.harderBy}% for every ${B.stages.harderEvery} [[how:stages|stages]] you've gone in`,
          `It never goes below ${B.stages.lowestChance}% or above ${B.skills.maxChance}%. The stage comes off before the ${B.skills.maxChance}% limit.`,
        ],
      },
      { title: "For example", lines: [example(1, "axe", 1, "Foraging"), example(8, "iron-axe", 11, "Foraging")] },
      findsTable("foraging"),
      {
        title: "What a go costs",
        lines: [
          `${energyOf("wooden")} energy with a Trusty Axe, down to ${energyOf("necronium")} with a Necronium one, and one use of the Axe, unless it's Trusty. You pay whether or not you find anything, and earn ${B.skills.xpPerTry} Foraging XP either way.`,
          `Past stage ${stageName(FORAGED.at(-1)!.from)} there's nothing new to find for now, only more of the last thing and harder goes. You can go back whenever you like.`,
          "[[how:auto|Auto]] goes for you.",
        ],
      },
    ],
    { facts: [{ label: "Where", value: "[[place:woodland]]" }, { label: "Needs", value: "[[item:axe|An Axe]]" }, { label: "At level 1", value: `${START}% of goes` }] },
  ),
  guide("stages", GATHERING, "Stages", "How you go deeper, and what it costs you", itemIcon("coal"), [
    {
      lines: [
        `The mine and the woods each have their own, starting at stage ${stageName(1)}, with no last one.`,
        `Find something on ${B.stages.catchesPerStage} goes and you move up. A miss doesn't count, but never sets you back.`,
        "You never lose a stage, whatever the season.",
      ],
    },
    {
      title: "It gets harder",
      lines: [`Every ${B.stages.harderEvery} stages take ${B.stages.harderBy}% off your chance, a point at a time.`],
      table: { head: ["Stage", "Takes off"], rows: STAGES_SHOWN.map((s) => [stageName(s), off(s) ? `${off(s)}%` : "Nothing"]) },
    },
    {
      title: "Going back",
      lines: ["You can play any stage you've cleared. Finds are easier there, but only what's open at that stage turns up. You keep what you find and the XP, but only your furthest stage moves you up.", "Clearing a stage has no prize of its own: what's new is what you can find."],
    },
    { title: "Bosses", lines: ["Some of the mine's stages are a fight. See [[how:bosses]]."] },
  ]),
  guide("bosses", GATHERING, "The mine's bosses", "Who blocks the way, and where", "/icons/enemy-scorchibald-1.png", [
    {
      lines: [
        `Eight stages of the mine hold a boss and nothing else. Beat it once and the next stage opens for good.`,
        "There's nothing to mine on a boss's stage. If you're not ready, go back a stage: you keep what you find, but it won't move you up.",
        "You choose when to fight, with the Fight button. Bring a [[item:sword|Sword]] and [[item:stone-armor|Armor]], and [[how:cooking|food]] if you have it. Lose or run, and you can try again as often as you like. The boss is at full health each time.",
        "Go back to a boss you've beaten and you can fight it again. It drops its item every time.",
      ],
    },
    {
      title: "All eight",
      table: { head: ["Stage", "Boss", "Health", "Guards"], rows: BOSSES.map((b) => [num(B.bosses[b.id].stage), `[[monster:${b.id}]]`, num(B.bosses[b.id].health), `[[item:${MINED.find((d) => d.from === B.bosses[b.id].stage + 1)!.itemId}]]`]) },
    },
    { lines: ["Each boss's page says who it's a fair fight for, and has its moves and your odds against it. [[how:fighting]] has every roll."] },
  ]),

  // ---- Farming
  guide(
    "farming",
    FARMING,
    "Growing crops",
    "From a seed to its last fruit",
    fieldIcon("sprout"),
    [
      {
        title: "Planting",
        lines: [`[[person:petunia]] sells the season's seeds for ${peachies(B.shops.seedPrice)}. Planting one takes an empty slot in a [[how:plots|plot]] and one use of your Watering can. Each crop grows in one season, and dies when that season ends.`, `Day ${B.farming.lastPlantingDay} is the last you can plant on. A later seed would never give you anything.`],
        table: { head: ["Crop", "Plant in", "Sells for"], rows: CROPS.map((c) => [`[[item:${c.id}|${c.name}]]`, months(c), peachies(B.shops.buys.petunia[c.id])]) },
      },
      {
        title: "Watering",
        lines: [
          `A seed needs water on ${B.farming.daysToSprout} different days to sprout.`,
          "After that, water it two days in a row and the second watering may give you a fruit, straight into your Bag. Keep watering and it can give one every day until its season ends. [[how:harvest]] has the roll.",
          "Water each plant once a day. A day you miss does it no harm, but the next watering won't give a fruit.",
          `Each one takes one use of the can and earns ${B.skills.xpPerWatering} Farming XP.`,
          `In November a new seed starts with ${B.blessings.novemberWateredDays} watered day.`,
        ],
      },
      {
        title: "What it costs",
        lines: [`Planting and watering cost the same: ${B.skills.waterEnergy.wooden} energy a crop with a Trusty Watering can, down to ${B.skills.waterEnergy.necronium} with a Necronium one, and one use of the can each.`],
      },
      { title: "All at once", lines: ["Plant all and Water all do every plot you own, as far as your seeds, energy and can go."] },
    ],
    { facts: [{ label: "Where", value: "[[place:plots]]" }, { label: "Needs", value: "[[item:watering-can|A Watering can]]" }, { label: "Sprouts after", value: `${B.farming.daysToSprout} watered days` }] },
  ),
  guide("harvest", FARMING, "Fruit", "The roll for each plant, each day", fieldIcon("pumpkin-ripe"), [
    { lines: ["There's no harvesting. Watering a plant that has sprouted, and that you watered yesterday too, rolls for its fruit. If it works it gives 1 fruit, straight into your Bag, and the plant stays."] },
    { title: "The roll", lines: [`A ${D100} against your Farming chance, the sum of:`, ...chanceSum("Farming", "Watering can", B.skills.gentlerBonusPerTier), "- what a [[how:magic|Luck rune]] on the can adds", `It never goes above ${B.skills.maxChance}%.`] },
    {
      title: "For example",
      lines: [
        `Farming level 1 with a Trusty can: ${START}% a plant, each day.`,
        `Farming level ${SKILLED} with [[item:diamond-watering-can|a Diamond Watering can]]: ${SKILLED_FRUIT}%.`,
        `A seed planted on a season's first day and never missed can roll ${FRUIT_DAYS} times. At ${START}% that's about ${upTo((FRUIT_DAYS * START) / SIDES, 0)} fruits.`,
      ],
    },
  ]),
  guide("plots", FARMING, "Plots", "More room to grow", fieldIcon("soil"), [
    { lines: ["Each plot has 10 slots, for one crop each. Plot 1 is free. You buy the others in order, each for twice the last, with no limit."], table: { head: ["Plot", "Costs"], rows: plots } },
  ]),

  // ---- Animals
  guide("animals", ANIMALS, "Cows and chickens", "Feeding, milk and eggs", "/icons/animal-cow.png", [
    {
      title: "Homes",
      lines: [
        `[[animal:cow|Cows]] live in [[place:barns]] and [[animal:chicken|chickens]] in [[place:coops]], ${B.animals.perBuilding} to each. [[person:walter]] builds them: the first barn costs ${costOf("barns")}, the first coop ${costOf("coops")}. The next one of the same kind costs double.`,
        `[[person:daisy]] sells cows for ${peachies(B.animals.cowPrice)} and chickens for ${peachies(B.animals.chickenPrice)}. A new one moves into the first open spot, starting with your first barn or coop.`,
      ],
    },
    {
      title: "Feeding",
      lines: [
        `Each barn and coop has one trough. Filling it takes ${B.animals.troughFeed} [[item:feed]] and ${B.animals.fillEnergy} energy, however many live there.`,
        "Fill it before you sleep. In the morning everyone there is fed for the day and the trough is empty again. So an animal you buy today can give tomorrow.",
      ],
    },
    {
      title: "The roll for milk and eggs",
      lines: [
        `Once a day for each animal, a ${D100} against your Ranching chance, the sum of:`,
        ...chanceSum("Ranching", "Milk pail", B.skills.gentlerBonusPerTier),
        `- +${B.blessings.decemberRanchingBonus}% in December, from the [[how:blessings|blessing]]`,
        "It gives 1 [[item:milk]] or 1 [[item:egg]]. An animal that wasn't fed never gives anything, but still costs you the energy.",
        `At level 1 with a Trusty pail that's ${START}%.`,
        `Each animal costs ${energyOf("wooden")} energy with a Trusty Milk pail, down to ${energyOf("necronium")} with a Necronium one, takes one use of the pail, and earns ${B.skills.xpPerTry} Ranching XP.`,
      ],
    },
    {
      title: "How long it takes, and what it sells for",
      lines: [
        "Fill the trough today, sleep, and tomorrow she can give Milk, or lay an Egg. The same again the day after, for as long as you keep the trough filled.",
        `[[item:milk]] sells for ${peachies(B.shops.buys.daisy.milk)} and an [[item:egg]] for ${peachies(B.shops.buys.daisy.egg)}. Both go into [[how:creamery|the creamery]] too.`,
      ],
    },
  ]),
  guide("dogs", ANIMALS, "Dog adventures", "Kennels, Cavaliers and what they find", menuIcon("dogs"), [
    { lines: [`[[place:dogs]] hold ${B.animals.perBuilding} [[animal:cavalier|Cavaliers]] each. The first costs ${costOf("dogs")}, and each one after costs double. [[person:daisy]] sells Cavaliers for ${peachies(B.animals.cavalierPrice)}, in two coats. A new one moves into the first open spot, starting with your first kennel.`, `Each kennel has one trough: ${B.animals.troughFeed} [[item:feed]] and ${B.animals.fillEnergy} energy before you sleep feeds every dog in it for the next day.`] },
    {
      title: "The rolls",
      lines: [
        `Once a day each dog can go on an adventure. First a ${D100} against your Ranching chance, the sum of:`,
        ...chanceSum("Ranching", "Milk pail", B.skills.gentlerBonusPerTier),
        `- +${B.blessings.decemberRanchingBonus}% in December, from the [[how:blessings|blessing]]`,
        "If that works, a d3 picks 1 [[item:oak-wood]], 1 [[item:stone]] or 1 [[item:trout]].",
        "A dog that wasn't fed can still go, but never finds anything.",
      ],
    },
    { title: "What it costs", lines: [`The same as milking a cow: ${energyOf("wooden")} energy with a Trusty Milk pail, down to ${energyOf("necronium")} with a Necronium one, and one use of the pail for each dog. Each earns ${B.skills.xpPerTry} Ranching XP.`] },
  ]),

  // ---- Making things
  guide("crafting", MAKING, "The workbench", "Making your own tools and armor", menuIcon("workbench"), [
    {
      lines: [
        `[[person:walter]] builds you a [[place:workbench]] for ${costOf("workbench")}. You only need one, and it never wears out.`,
        `Each craft takes its materials and ${B.crafting.energy} energy (sawing planks takes none), always works, and is ready at once. It earns no XP.`,
        "A tool you make is just as good as one from a shop.",
      ],
    },
    {
      title: "The path up",
      lines: [
        "Saw any wood into [[item:wood-planks]] here first: one plank a wood, for no energy, as many as you like at once.",
        "Stone tools take [[item:wood-planks]] and [[item:stone]]. Above that, the same recipes take ingots, or Diamonds, in place of the stone.",
        "Ore becomes an ingot in a [[how:smelting|smelter]]. An [[item:uncut-diamond]] is cut into a [[item:diamond]] right here at the workbench.",
        "Armor takes only its own material.",
        "A [[item:glass-bottle]] and [[item:paper]] are made here too, for [[how:alchemy|alchemy]] and [[how:magic|magic]].",
      ],
    },
    {
      title: "What each tool takes",
      lines: ["The material is Stone, an ingot or a Diamond, whichever the tier is made of."],
      table: {
        head: ["Tool", "Wood Planks", "Material"],
        rows: TOOL_KINDS.map((kind) => {
          const needs = B.crafting.recipes[`stone-${kind}`] as Partial<Record<ItemId, number>>;
          return [TOOL_NAMES[kind], needs["wood-planks"] ? num(needs["wood-planks"]) : "None", num(needs.stone!)];
        }),
      },
    },
    { title: "Every recipe", lines: ["The Recipes section of the library lists them all, and each item's page has its own."] },
  ]),
  guide("cooking", MAKING, "Cooking and eating", "Recipes, and what food gives you", menuIcon("kitchen"), [
    { lines: [`[[person:walter]] builds you a [[place:kitchen]] for ${costOf("kitchen")}. You only need one.`, `Each dish takes ${B.kitchen.energy} energy, always works, and is ready at once.`] },
    { ...recipesAt("kitchen"), lines: ["Any Common fish works in place of the Trout. See [[how:fish-rarity]]."] },
    {
      title: "What food gives",
      lines: ["Tap food in your Bag to eat it, or drink it. It never takes you past your maximum, and you can't eat what would give you nothing.", "In a battle, eat with the Item button. It uses your turn, so the monster gets its attack."],
      table: { head: ["Food", "Gives"], rows: Object.entries(B.food).map(([id, food]) => [`[[item:${id}]]`, gainText(food)]) },
    },
    { lines: ["[[how:selling|The shops]] buy what you cook, but for less than what goes in it. [[item:cheese]] and [[item:yogurt]] come from the [[how:creamery|creamery]], and [[item:milk]] straight from the cow."] },
  ]),
  guide("smelting", MAKING, "Smelting", "Ingots, Glass and Coal overnight", menuIcon("smelters"), [
    {
      lines: [
        `[[person:walter]] builds [[place:smelters]]. The first costs ${costOf("smelters")}, and each one after costs double.`,
        `Loading one takes ${B.smelting.loadEnergy} energy, and it's done after a night's sleep. Taking it out takes ${B.smelting.takeEnergy}, and it waits until you do. It always works, and what's inside can't be taken back.`,
        "Each smelter makes 1 thing a night, so more smelters means more ingots a day.",
      ],
    },
    recipesAt("smelters"),
    {
      title: "Coal",
      lines: [
        `Nearly everything here needs [[item:coal]]. You can mine it from stage ${stageName(MINED.find((d) => d.itemId === "coal")!.from)}, or smelt it from ${B.smelting.recipes.coal["wood-planks"]} [[item:wood-planks]]. From stage ${COAL_GONE} on the mine has none, so go back a few stages for it.`,
        "[[person:rocky]] buys ingots and Glass, for less than what goes in them. Ingots make [[how:crafting|tools and armor]], and Glass goes into an [[place:aquarium|aquarium]], an [[place:alchemy|alchemy stand]] or a [[item:glass-bottle]].",
      ],
    },
  ]),
  guide("creamery", MAKING, "The creamery", "Mayonnaise, Cheese and Yogurt from Milk", menuIcon("creamery"), [
    {
      lines: [
        `[[person:walter]] builds [[place:creamery|creameries]]. The first costs ${costOf("creamery")}, and each one after costs double.`,
        `Loading one takes ${B.creamery.loadEnergy} energy, and it's done after a night's sleep. Taking it out takes ${B.creamery.takeEnergy}, and it waits until you do. It always works.`,
      ],
    },
    recipesAt("creamery"),
    {
      title: "What they're for",
      lines: [
        `Mayonnaise sells for ${peachies(B.shops.buys.daisy.mayonnaise)} and can't be eaten on its own. Cheese sells for ${peachies(B.shops.buys.daisy.cheese)}, or you can eat it.`,
        "[[item:yogurt]] is mostly for eating: it sells for less than what goes in it. See [[how:cooking]].",
      ],
    },
  ]),

  guide("alchemy", MAKING, "Alchemy", "Brewing potions overnight", menuIcon("alchemy"), [
    {
      lines: [
        `[[person:brewce]] sells [[place:alchemy|alchemy stands]]. The first costs ${costOf("alchemy")}, and each one after costs double.`,
        `Loading one takes ${B.alchemy.loadEnergy} energy, and it's done after a night's sleep. Taking the potion takes ${B.alchemy.takeEnergy}, and it waits until you do. It always works, and what's inside can't be taken back.`,
      ],
    },
    { ...recipesAt("alchemy"), lines: ["Any Common fish works in place of the Trout: you pick which. See [[how:fish-rarity]].", "A [[item:glass-bottle]] is made at your [[place:workbench]] from a [[item:glass]]."] },
    {
      title: "Drinking it",
      lines: [`A Health Potion gives ${B.food["health-potion"].health} health, more than any food, and no energy. Drink it from your Bag, or in a battle with the Item button, where it uses your turn. It never takes you past your maximum, and you can't drink one at full health.`],
    },
  ]),
  guide("magic", MAKING, "The magic table", "Spell scrolls, runes and enchanting", menuIcon("magic-table"), [
    { lines: [`[[person:brewce]] sells the [[place:magic-table]] for ${costOf("magic-table")}. You only need one. Every scroll, rune and enchantment takes ${B.magic.energy} energy and always works.`] },
    { ...recipesAt("magic-table", (id) => !runeOf(id)), title: "Spell scrolls", lines: ["[[item:paper]] is made at your [[place:workbench]] from [[item:wood-planks]]."] },
    {
      title: "Casting Firebolt",
      lines: [
        `Use it in a battle with the Item button. It rolls to hit just as a [[item:sword|Trusty Sword]] does, with your Combat level, and does ${1 + FIREBOLT.damageBonus} to ${FIREBOLT.damageDie + FIREBOLT.damageBonus} damage. [[how:fighting]] has the sums.`,
        `It takes ${FIREBOLT.energy} energy and your turn, and earns ${B.skills.xpPerTry} Combat XP. The scroll is used up, hit or miss. It wears no Sword and works without one in your hand, though starting a fight still takes one.`,
        `Its damage is fire. A monster that's weak to fire takes ${B.combat.weakTimes} times as much. None are for now.`,
      ],
    },
    {
      ...recipesAt("magic-table", (id) => runeOf(id) !== null),
      title: "Making runes",
      lines: [
        "The wood decides the tier: [[item:maple-wood]] for the first, [[item:willow-wood]] for the second and [[item:cherry-wood]] for the third. The other thing decides the kind.",
        "Any Common fish work for a Water rune, and you can mix them.",
      ],
    },
    {
      title: "Enchanting",
      lines: [
        "A rune goes on one tool you own, new or used, and stays on it. The tool keeps the uses it had. Each tool holds one enchantment, and an enchanted tool glows in its rune's color and has the rune in its name.",
        "The tier never matters, but not every rune does something for every tool. The table below says what each goes on.",
        `Efficiency rounds the energy down, but a use always costs at least ${B.magic.leastEnergy}. Luck counts toward the same most as any other bonus. Unbreaking makes the uses a tool has left go further, even on a used one.`,
        `Wisdom counts every use, every crop you water and every hit you take in Armor.`,
        "An element on a Sword makes all its damage that element. On Armor it blocks more of that element, and nothing more of anything else. No monster attacks with one, or is weak to one, for now.",
        `Each element belongs to a season: ${ELEMENTS.map((e) => `${e[0]!.toUpperCase()}${e.slice(1)} to ${MONTH_NAMES[B.magic.elements[e]]}`).join(", ")}.`,
        "When the tool breaks, the rune is gone with it.",
        "An enchanted tool can go in a [[how:guilds|guild's chest]] or to a guildmate as a gift, and keeps its enchantment.",
      ],
      table: { head: ["Rune", "What it does"], rows: RUNES.map((r) => [`[[item:${r}|${runeName(r)}]]`, runeLine(r)]) },
    },
    {
      title: "What goes on what",
      table: { head: ["Tool", "Runes"], rows: TOOL_KINDS.map((k) => [TOOL_NAMES[k], [...new Set(RUNES.filter((r) => runeFits(r, toolsOf(k).at(-1)!.itemId)).map((r) => runeName(r).slice(0, -2)))].join(", ")]) },
    },
  ]),

  // ---- Fighting
  guide(
    "fighting",
    FIGHTING,
    "How a fight works",
    "Every roll, in order",
    itemIcon("iron-sword"),
    [
      {
        title: "Before it starts",
        lines: [`Starting a fight takes ${B.delving.startEnergy} energy, and you need a [[item:sword|Sword]] in use and enough energy left for one attack. Nothing jumps out at you: a fight only starts when you tap the button.`],
      },
      {
        title: "Who goes first",
        lines: [
          `You and the monster each roll a d${B.combat.initiativeDie}. You add your Combat level, it adds its initiative. The higher goes first, and on a tie, you do.`,
          "If the monster is first, it attacks once right away. After that it's your turn, then its turn, until someone's health is gone.",
        ],
      },
      {
        title: "Does it hit?",
        lines: [
          `The attacker rolls a ${D100}. The same sum works for both sides:`,
          `- You: ${B.combat.baseHit}% + your Combat level + your Sword's bonus − the monster's defense.`,
          `- The monster: ${B.combat.baseHit}% + its offense − your Combat level.`,
          `It's never under ${B.combat.lowestHit}% or over ${B.combat.highestHit}%. [[how:hit-chance]] has it all in tables.`,
        ],
      },
      {
        title: "How hard?",
        lines: [
          `- You: a d${B.combat.swordDie} + your Sword's damage − the monster's armor.`,
          "- The monster: its move's die + its extra damage − your Armor.",
          `A hit always does at least ${B.combat.leastDamage}, whatever the armor.`,
        ],
      },
      {
        title: "Swords and Armor",
        table: {
          head: ["Tier", "To hit", "Damage", "Armor blocks"],
          rows: toolsOf("sword").map((t) => [`[[item:${t.itemId}|${tierWord(t.tier)}]]`, `+${t.attackBonus}%`, `${1 + t.damageBonus} to ${B.combat.swordDie + t.damageBonus}`, t.tier === "wooden" ? "None" : num(B.combat.armor[t.tier])]),
        },
      },
      {
        title: "For example",
        lines: [
          `Combat level ${5} with [[item:iron-sword|an Iron Sword]] and [[item:iron-armor]] against [[monster:scorchibald]]:`,
          `You hit ${B.combat.baseHit} + ${5} + ${B.combat.attackBonus.iron} − ${B.bosses.scorchibald.defense} = ${hitChance(5, B.combat.attackBonus.iron, B.bosses.scorchibald.defense)}% of the time, for ${1 + B.combat.damageBonus.iron} to ${B.combat.swordDie + B.combat.damageBonus.iron}.`,
          `It hits ${B.combat.baseHit} + ${B.bosses.scorchibald.offense} − ${5} = ${hitChance(B.bosses.scorchibald.offense, 0, 5)}% of the time. Its Belly Bump does ${1 + B.bosses.scorchibald.damageBonus} to ${B.combat.moves["belly-bump"].damageDie + B.bosses.scorchibald.damageBonus}, less the ${B.combat.armor.iron} your Armor blocks.`,
        ],
      },
      {
        title: "The monster's moves",
        lines: [`Each monster has a weak move that's always ready and a strong one. At the start of its turn it rolls a die for the strong one, and on a 1 uses it at once. Each monster's page has both.`],
      },
      {
        title: "Your turn",
        lines: [
          `Attack takes ${energyOf("wooden")} energy with a Trusty Sword, down to ${energyOf("necronium")} with a Necronium one, hit or miss, and one use of the Sword, unless it's Trusty. It earns ${B.skills.xpPerTry} Combat XP, and so does each hit you take in Armor.`,
          "Item eats one [[how:cooking|food]] or drinks a potion, which costs no energy, or casts a [[how:magic|spell scroll]]. Any of them uses your turn.",
          "Switching Swords or Armor is free and uses no turn.",
          "Run always works and costs nothing. Going to another page is running away too, and the next fight starts fresh. Close the game, and the fight waits for you.",
          "Until it ends you can't fish, mine, forage, start another fight or sleep.",
          "Auto attacks for you until the fight ends, your energy runs out or your Sword breaks. It doesn't stop when your health is low, so it can lose.",
        ],
      },
      { title: "How it ends", lines: ["Win and you get the monster's item, every time.", `Lose and you're sent home to sleep, with ${B.combat.lostHealth} health and ${B.combat.lostEnergy} energy. You never lose Peachies or items.`] },
    ],
    { facts: [{ label: "Needs", value: "[[item:sword|A Sword]]" }, { label: "Trains", value: "[[how:skills|Combat]]" }] },
  ),
  guide("hit-chance", FIGHTING, "Your chance to hit", "By Combat level, Sword and monster", itemIcon("gold-sword"), [
    {
      title: "By level and Sword",
      lines: ["Against no defense at all. Take off the monster's defense, 1% for each point.", `It's never under ${B.combat.lowestHit}% or over ${B.combat.highestHit}%, but the limit comes after the defense: points past it still count against a tough one.`],
      table: { head: ["Sword", ...COMBAT_SHOWN.map((l) => `Level ${l}`)], rows: toolsOf("sword").map((t) => [tierWord(t.tier), ...COMBAT_SHOWN.map((l) => `${B.combat.baseHit + l + t.attackBonus}%`)]) },
    },
    {
      title: "Against the mine's bosses",
      lines: ["With the Combat level and Sword each one is made for. Each boss's page says which."],
      table: {
        head: ["Boss", "Defense", "You hit", "It hits"],
        rows: BOSSES.map((b) => {
          const { combat, tier } = B.workedOut.bossReady[b.id];
          const s = B.bosses[b.id];
          return [`[[monster:${b.id}]]`, num(s.defense), `${hitChance(combat, B.combat.attackBonus[tier], s.defense)}%`, `${hitChance(s.offense, 0, combat)}%`];
        }),
      },
    },
    {
      beta: true,
      title: "Down the dungeon",
      lines: ["What a monster's defense takes off your chance, and what its offense adds to its own, by stage."],
      table: { head: ["Stage", "Off yours", "On its own"], rows: DEPTHS_SHOWN.map((d) => { const m = monsterStats("rattlebones", d); return [stageName(d), `${m.defense}%`, `${m.offense}%`]; }) },
    },
    { lines: ["[[how:fighting]] has the rest of the sums."] },
  ]),
  guide(
    "delving",
    FIGHTING,
    "Delving",
    "Going down the dungeon",
    menuIcon("delving"),
    [
      {
        lines: [
          `${DUNGEON.name} goes down stage by stage, with no end. Win a fight on your deepest stage and the next one opens. You never lose a stage, and you can go back to any you've cleared.`,
          `Each fight is with [[monster:rattlebones]], the [[monster:pond-serpent]] or [[monster:sasquatch]], each as likely.`,
          `Starting one takes ${B.delving.startEnergy} energy. [[how:fighting]] has the rest.`,
        ],
      },
      {
        title: "How they grow",
        lines: [
          `A monster has ${monsterHealth(1)} health on stage ${stageName(1)} and ${B.delving.healthPerLevel} more each stage. Every ${B.delving.strongEvery}th stage holds a stronger one, with ${B.delving.strongTimes} times the health: ${monsterHealth(B.delving.strongEvery)} on stage ${stageName(B.delving.strongEvery)}, ${monsterHealth(2 * B.delving.strongEvery)} on ${stageName(2 * B.delving.strongEvery)}.`,
          `Offense, defense and initiative go up by 1 every ${B.combat.monsters.rattlebones.offenseEvery} stages, and damage by 1 every ${B.combat.monsters.rattlebones.damageEvery}.`,
        ],
      },
      { title: "What you win", lines: [`A keepsake every time, which [[person:marnie]] buys for ${peachies(B.shops.buys.marnie.bone)}.`] },
    ],
    { beta: true },
  ),

  // ---- Town
  guide("selling", TOWN, "Buying and selling", "Who buys what, and how", itemIcon("gold"), [
    {
      lines: [
        "Each shop buys its own kind of thing, always at the same price. Sell from your Bag wherever you are, or with the Sell button at a shop. It takes no energy and no time.",
        "What you make sells for half of what its materials sell for, rounded down, so it's for clearing out your Bag. What can't be made, such as clothes and seeds, sells for half its price in the shop.",
        "A worn tool sells for the uses it has left, and a [[how:magic|rune]] on it adds nothing.",
        "Nobody buys Trusty tools, Feed, or [[item:medals|medals]].",
      ],
    },
    {
      title: "Who buys what",
      rows: [
        { id: "person:gill", note: "fish, Fishing poles and Cooked Fish" },
        { id: "person:rocky", note: "anything from the mine, ingots, Glass, jewels and Pickaxes" },
        { id: "person:petunia", note: "crops, seeds, Coffee and Watering cans" },
        { id: "person:marnie", note: "keepsakes, Swords and Armor" },
        { id: "person:walter", note: "wood and finds, Honey and Axes" },
        { id: "person:brewce", note: "potions, scrolls, runes, Glass Bottles and Paper" },
        { id: "person:daisy", note: "what your animals give, what your creamery makes, Scrambled Eggs and Milk pails" },
        { id: "person:taylor", note: "clothes, but not the last one of something you're wearing" },
      ],
    },
    { title: "Buying", lines: [`Seeds and Feed come 1 to ${B.shops.maxPurchase} at a time. Tools come one at a time, and you can own as many as you like.`] },
  ]),
  guide("jobs", TOWN, "Jobs and hearts", "Helping out from the News Board", gameIcon("heart-full"), [
    {
      title: "Jobs",
      lines: [
        `Each morning [[place:news|the News Board]] fills up to ${B.jobs.onBoard} jobs. Each is from one of ten townspeople, at random (everyone but [[person:brewce]] and [[person:taylor]]), asking for ${B.jobs.quantity} [[item:wood-planks]] or [[item:stone]].`,
        `A job pays ${B.jobs.bonusPercent}% more than a shop does, to the nearest Peachy: ${B.jobs.quantity} × ${B.shops.buys.walter["wood-planks"]} + ${B.jobs.bonusPercent}% = ${peachies(jobPrice(B.shops.buys.walter["wood-planks"]))}.`,
        `Handing one over takes ${B.jobs.energy} energy. It stays up for ${B.jobs.lastsDays} days, counting the day it appears, and letting one go costs you nothing. A job you finish is replaced the next morning.`,
      ],
    },
    {
      id: "hearts",
      title: "Hearts",
      lines: [
        `Each job gives you ${heartsText(B.jobs.heartsPerJob)} of a heart with whoever asked, up to ${B.jobs.maxHearts} hearts each. You never lose them.`,
        "Someone with full hearts still asks and still pays. Hearts don't do anything else yet.",
        "See everyone's in [[place:relationships]].",
      ],
    },
  ]),
  guide("town-goal", TOWN, "Town goal and medals", "Giving together at All Together Now", menuIcon("community-center"), [
    {
      lines: [
        "Each real week the whole town works toward one goal: [[item:wood-planks]] one week, [[item:stone]] the next. The two together are a round.",
        `Every round asks for ${B.community.loopGrowth} times as much as the last, rounded up. Miss a goal and it starts over from round 1.`,
        "A week starts at midnight UTC on Monday. Across the Americas that's Sunday afternoon or evening, so give before then.",
      ],
      table: { head: ["Round", "Goal for each"], rows: goals.map((g, i) => [num(i + 1), num(g)]) },
    },
    {
      title: "Giving",
      lines: ["Give as much as you like to [[person:bonnie]], even after the goal is reached. Everything counts toward your place, and you get nothing back for it. It takes no energy.", `The most in one go is ${num(B.community.maxGift)}.`, "[[place:bonnie]] shows the three biggest givers this week, and your own place."],
    },
    { title: "Medals", lines: ["If the goal is met, the three who gave the most get a [[item:medals|medal]]: gold, silver or bronze. On a tie, whoever got to that amount first is ahead. It comes in the mail: take it from your [[place:mailbox]]."] },
  ]),
  guide("guilds", TOWN, "Guilds", "Playing together at Join the Club", personIcon("buddy"), [
    {
      lines: [
        `Start a guild with [[person:buddy]] for ${peachies(B.guilds.createPrice)}, or join one free with its code. You can be in as many as you like, and each holds up to ${B.guilds.maxMembers} players.`,
        "Members can see each other's profile, farm, [[place:aquarium|aquarium]] and Bag, Peachies included.",
      ],
    },
    {
      title: "Getting in",
      lines: [
        "A code is eight letters and numbers, like ABCD-EFGH. Capitals and the dash don't matter. Only the guild master can see it, so ask them. Two guilds can have the same name, but never the same code.",
        "Leaving is free, and you can come back with the code.",
      ],
    },
    {
      title: "The chest",
      lines: [
        "Anyone in the guild can put things in, Peachies too, and anyone can take them out. Nobody can see who took what.",
        `Up to ${num(B.guilds.maxMove)} of one thing goes in or out at a time.`,
        "[[item:medals|Medals]] can't go in, or be given away.",
        "Tools keep the uses they had. The ones with the same uses left go in or out together, and the one you're using goes last. Trusty tools can't go in.",
        "When the last member leaves, the guild closes and what's in its chest is gone.",
      ],
    },
    { title: "Gifts", lines: ["Tap Send a gift on a guildmate's page to send something from your Bag. It's free, and waits in their [[place:mailbox|Mailbox]] until they take it, however long that is. Anything can be sent but Trusty tools and armor, and tools keep their uses and their rune."] },
    { title: "The guild master", lines: ["Whoever starts it. They can copy the code or make a new one, and remove people, which changes the code too. If they leave, the longest member takes over."] },
  ]),

  // ---- Games
  guide(
    "slots",
    GAMES,
    "Slots",
    "The odds, and what they cost you",
    menuIcon("slots"),
    [
      {
        lines: [
          `A spin costs ${peachies(B.casino.playGold)} and ${B.casino.playEnergy} energy. A win pays back ${peachies(B.casino.winGold)}.`,
          `It rolls a ${D100}, and ${B.casino.slotsWinFrom} or more wins: ${upTo(slotsWin * SIDES, 1)}% of spins. A win shows three of a kind. Which kind it is makes no difference.`,
          "It earns no XP.",
        ],
      },
    ],
    { facts: [{ label: "Where", value: "[[place:lola]]" }] },
  ),
  guide(
    "blackjack",
    GAMES,
    "Blackjack",
    "The rules at Lola's table",
    menuIcon("blackjack"),
    [
      {
        lines: [
          `A hand costs ${peachies(B.casino.playGold)} and ${B.casino.playEnergy} energy. A win pays back ${peachies(B.casino.winGold)}.`,
          "One deck of 52 cards, shuffled for every hand. Get closer to 21 than the dealer without going over.",
          "Number cards count their number, a jack, queen or king counts 10, and an ace 11 or 1, whichever is better.",
          "You get two cards, and so does the dealer, with one face down until you stand. Hit for another, or Stand to stop. Over 21 loses at once, and at exactly 21 you stand.",
          `The dealer then draws until ${B.casino.dealerStandsOn} or more. If they go over 21, you win. A tie loses.`,
          "Leave in the middle of a hand and it waits for you. It earns no XP.",
        ],
      },
    ],
    { facts: [{ label: "Where", value: "[[place:lola]]" }] },
  ),
  guide(
    "hay-there",
    GAMES,
    "Hay There",
    "The hen, the hay and what a run pays",
    menuIcon("hay-there"),
    [
      {
        lines: [
          `Tap to flap the hen between the hay bales. A run takes ${B.hayThere.energy} energy and no Peachies.`,
          `Every ${B.hayThere.balesPerGold} bales wins you 1 Peachy, however far you fly. Stop any time and you keep what you've won.`,
          `Every ${B.hayThere.harderEvery} bales it gets ${upTo((B.hayThere.speedStep / B.hayThere.speed) * SIDES, 0)}% of its starting speed faster, and the gaps ${upTo((B.hayThere.gapStep / B.hayThere.gap) * SIDES, 0)}% tighter. After ${hardest} bales it stays as hard as it is.`,
        ],
      },
    ],
    { facts: [{ label: "Where", value: "[[place:lola]]" }] },
  ),
  guide(
    "rooms",
    GAMES,
    "Rooms",
    "Play with friends and people from town",
    menuIcon("rooms"),
    [
      {
        lines: [
          "Rooms are in [[place:lola]], on the Rooms tab. They're free and just for fun: nothing is spent, and nothing is won.",
          `Create a room and you're its host. Add people from town, ask friends in, or both: a room holds ${B.rooms.maxPlayers}. The host picks the game, and can kick anyone.`,
          "The games are [[how:golf]], [[how:chess]], [[how:carrom]], [[how:poker]], [[how:mexican-train]], [[how:peachy-cart]], [[how:peachy-dash]] and [[how:garden-snakes]]. When a game takes fewer than are in the room, the host picks who plays, and the rest watch.",
          "You can be in one room at a time. When the host leaves, it closes for everyone.",
        ],
      },
      {
        title: "With friends",
        lines: [
          `The host taps Show code, and friends type it on their Rooms tab. It lets people in for ${B.rooms.inviteMinutes} minutes, or until the game starts. In [[how:garden-snakes]] it goes on working while you play. Everyone needs the same version of Peachy Acres.`,
          "Your phones talk straight to each other. Some networks don't allow that: the same Wi-Fi works best.",
          `If your game closes, open the Rooms tab and tap Go back. Until then your turns pass quickly, but in chess you get the whole time, in Peachy Cart your cart stands still, in Peachy Dash you go on from your last checkpoint, and in Garden Snakes your snake turns into crops. A room lasts up to ${B.rooms.roomHours} hours.`,
        ],
      },
    ],
    { facts: [{ label: "Where", value: "[[place:lola]]" }] },
  ),
  guide(
    "tug-of-war",
    GAMES,
    "Tug of War",
    "Reel in fish before they snap the line",
    menuIcon("tug-of-war"),
    [
      {
        lines: [
          `Free, for one player, and just for fun: it costs nothing and gives nothing. A round is ${B.miniGames.rounds.fish} fish, one after another.`,
          `Hold anywhere to reel. Let go when the fish pulls: ${B.miniGames.tug.redSeconds} seconds in the red and the line snaps.`,
          `A fish not landed in ${B.miniGames.tug.seconds} seconds gets away.`,
        ],
      },
      { title: "Score", lines: [`${B.miniGames.score.fish} for each fish you land, and ${B.miniGames.score.second} for every second it had left. Your best is kept on this phone.`] },
    ],
    AT_LOLAS,
  ),
  guide(
    "dig-site",
    GAMES,
    "Dig Site",
    "Crack the rock and find what's under it",
    menuIcon("dig-site"),
    [
      {
        lines: [
          `Free, for one player, and just for fun: it costs nothing and gives nothing. ${B.miniGames.rounds.finds} things are hidden in ${B.miniGames.dig.side} by ${B.miniGames.dig.side} tiles of rock, and you get ${B.miniGames.dig.swings} swings.`,
          "A swing cracks a tile twice and those beside it once. The third crack opens a tile.",
          "Rock that glints has something under it. Dig there.",
        ],
      },
      { title: "Score", lines: [`${B.miniGames.score.find} for each thing you find, and ${B.miniGames.score.swing} for every swing left once you have them all. Your best is kept on this phone.`] },
    ],
    AT_LOLAS,
  ),
  guide(
    "chop-chop",
    GAMES,
    "Chop Chop",
    "Chop the tree, and mind the branches",
    menuIcon("chop-chop"),
    [
      {
        lines: [
          "Free, for one player, and just for fun: it costs nothing and gives nothing.",
          `Tap the left or right half of the screen to chop from that side. The tree is ${B.miniGames.rounds.logs} logs of ${B.miniGames.chop.chopsPerLog} chops, and you have ${B.miniGames.chop.seconds} seconds from the first one.`,
          "A branch on your head ends the round. Chop from the side without one.",
          `${B.miniGames.chop.hives} beehives fall in a round. Tap them.`,
        ],
      },
      { title: "Score", lines: [`${B.miniGames.score.chop} for each chop, ${B.miniGames.score.hive} for each beehive, and ${B.miniGames.score.second} for every second left once the tree is down. Your best is kept on this phone.`] },
    ],
    AT_LOLAS,
  ),
  guide(
    "golf",
    GAMES,
    "Golf",
    "Four holes, one for each season, picked at random",
    menuIcon("golf"),
    [
      {
        lines: [
          "Golf is played in a [[how:rooms|room]]. Drag back anywhere and let go: the ball goes the other way, harder the longer you drag.",
          `Everyone takes one shot in turn, with ${B.golf.turnSeconds} seconds each. You have ${B.golf.maxShots} shots a hole, and a ball that isn't in by then scores ${B.golf.maxShots + 1}. The lowest total wins.`,
          "A ball going too fast rolls over the hole. Balls bump each other, so you can knock someone away, or in.",
        ],
      },
      {
        title: "The holes",
        lines: [
          `Each season has ${COURSES.spring.length} holes, and every game picks one of each at random. None goes in with a straight shot: go around, or bounce off something.`,
          "Red edges stop your ball: fences, hay bales, rocks, cows and chickens.",
          "Yellow edges slow it down: Summer's soil and Fall's leaves.",
          "Green edges slow it down and smash: pots, crates, pumpkins and snowmen.",
          "Blue is Spring's pond: your ball goes back to where it was, and the shot counts.",
          "On Winter's ice a ball hardly slows at all.",
        ],
      },
    ],
    { facts: [{ label: "Where", value: "[[place:lola]]" }] },
  ),
  guide(
    "chess",
    GAMES,
    "Chess",
    "A game for two, with a minute a move",
    menuIcon("chess"),
    [
      {
        lines: [
          `Chess is played in a [[how:rooms|room]], by two. All the usual rules are in. You have ${B.chess.turnSeconds} seconds for each move, and lose when they run out.`,
          "Tap a piece to see where it can go, then tap a square, or drag it there. A pawn that reaches the other end becomes a queen, rook, bishop or knight: you choose.",
          "People from town are easy to beat.",
        ],
      },
      {
        title: "How it ends",
        lines: [
          "Checkmate wins. So does the other player resigning, leaving or running out of time.",
          "It's a draw when the player to move has no move and isn't in check, when neither side has enough pieces left to win, when the same position comes a third time, after fifty moves each with nothing taken and no pawn moved, or when time runs out against only a king.",
        ],
      },
    ],
    { facts: [{ label: "Where", value: "[[place:lola]]" }] },
  ),
  guide(
    "carrom",
    GAMES,
    "Carrom",
    "Flick the striker, sink the pieces",
    menuIcon("carrom"),
    [
      {
        lines: [
          "Carrom is played in a [[how:rooms|room]], one against one or two against two. Partners share a color and sit across from each other, with strikers alike.",
          `Who breaks is random, and has white. The other side has black. The first side with all ${B.carrom.pieces} of its pieces in wins, once the red queen is covered, whoever covered her.`,
          `Slide your striker along your line, then drag back and let go: it goes the other way, harder the longer you drag. You have ${B.carrom.turnSeconds} seconds a shot, and turns go counterclockwise.`,
          "Sink one of yours and you shoot again. Sink only theirs and your turn ends, and it counts for them.",
        ],
      },
      {
        title: "The queen",
        lines: [
          "You can sink her once you have a piece of your own in, or on the same shot as one. Then cover her: sink one of yours on that shot, or on the next one, which you get for her.",
          "Miss, foul or run out of time and she goes back to the middle.",
        ],
      },
      {
        title: "Careful",
        lines: [
          "Sink your striker and your turn ends. Your pieces from that shot come back, and one more of yours that was in. With none in, you owe one: the next you sink comes back.",
          "Sink your last piece before the queen is covered and you lose.",
          "Sink the other side's last piece and they win.",
        ],
      },
    ],
    { facts: [{ label: "Where", value: "[[place:lola]]" }] },
  ),
  guide(
    "poker",
    GAMES,
    "Poker",
    "Texas Hold'em, and which hand beats which",
    menuIcon("poker"),
    [
      {
        lines: [
          `Poker is played in a [[how:rooms|room]], by ${B.rooms.minPlayers} to ${B.rooms.maxPlayers}. Everyone starts with ${B.poker.chips} chips, only for the game, and the last one with chips wins.`,
          "You get two cards that only you see. Five more come on the table: three, then one, then one, with a round of bets before and after each. The best five of the seven win the pot.",
          "Under your cards it says what you have so far, like \"Two pair\". Only you see it.",
          `Two players a hand must bet before the cards: the blinds. They start at ${B.poker.blinds[0][0]} and ${B.poker.blinds[0][1]}, and go up every ${B.poker.handsPerLevel} hands.`,
          `You have ${B.poker.turnSeconds} seconds to fold, check, call or raise. When they run out, you check if you can, and fold if you can't.`,
          "All in for less than the others? You can win only as much from each as you put in.",
        ],
      },
      {
        title: "Best to worst",
        lines: [
          "Straight flush: five in a row, all one suit.",
          "Four of a kind.",
          "Full house: three of a kind and a pair.",
          "Flush: five of one suit.",
          "Straight: five in a row. An ace is high or low.",
          "Three of a kind.",
          "Two pair.",
          "Pair.",
          "High card. Between two equal hands, the higher cards win, and if those are the same too, the pot is split.",
        ],
      },
    ],
    { facts: [{ label: "Where", value: "[[place:lola]]" }] },
  ),
  guide(
    "mexican-train",
    GAMES,
    "Mexican Train",
    "Dominoes on trains: be the first to play them all",
    menuIcon("mexican-train"),
    [
      {
        lines: [
          `Mexican Train is played in a [[how:rooms|room]], by ${B.rooms.minPlayers} to ${B.rooms.maxPlayers}. Whoever plays their last domino first wins. A game is one round.`,
          `A random double goes in the middle, and every train starts from its number. ${B.train.dealt.map((d, i) => `${i ? B.train.dealt[i - 1]!.players + 1 : B.rooms.minPlayers} to ${d.players} players get ${d.each} dominoes each`).join(", ")}. The rest are the boneyard.`,
          "You can play on your own train, on the Mexican Train, and on anybody's train that's open. The number has to match the train's end.",
        ],
      },
      {
        title: "Your turn",
        lines: [
          "Tap a domino that's raised, then a train that's lit up. Tap a train at any other time to see all of it.",
          "You play one domino a turn. If one fits, you have to play. If none does, draw one: if that fits, play it. If not, your train opens, and anyone can play on it until you do.",
          `You have ${B.train.turnSeconds} seconds. When they run out, your train opens and the turn passes.`,
        ],
      },
      {
        title: "Doubles",
        lines: [
          "After a double you play again, and have to cover it with the same number. If you can't, draw one. If that doesn't cover it, your train opens.",
          "Until it's covered, everyone in turn has to try, and nobody can play anywhere else.",
          "A double that nobody could ever cover counts as covered.",
        ],
      },
      {
        title: "The end",
        lines: ["Everyone else is placed by the dots they have left: the fewer the better. If the boneyard is empty and nobody can play, the fewest dots win.", "When someone leaves, their dominoes go back in the boneyard and their train is open to everyone."],
      },
      { title: "Villagers", lines: ["All of them are easy to beat. They play whatever has the most dots."] },
    ],
    { facts: [{ label: "Where", value: "[[place:lola]]" }] },
  ),
  guide(
    "peachy-cart",
    GAMES,
    "Peachy Cart",
    "Race fruit in crates around the orchard",
    menuIcon("peachy-cart"),
    [
      {
        lines: [
          `Peachy Cart is raced in a [[how:rooms|room]], by ${B.rooms.minPlayers} to ${B.rooms.maxPlayers}, all at once. ${B.cart.laps} laps of the orchard, and the lowest time wins. There are no items.`,
          "Everyone picks a fruit. They all drive the same, and where you start is random.",
          `Once somebody has finished, the others have ${B.cart.finishSeconds} seconds. No race lasts longer than ${B.cart.raceSeconds / 60} minutes.`,
        ],
      },
      {
        title: "Driving",
        lines: [
          "Hold A for gas, and steer with left and right. B brakes, then backs up.",
          `On grass you go at most ${Math.round(B.cart.grass * 100)}% as fast, and trees stop you. Carts that touch push each other apart and lose a little speed.`,
          "A lap counts only when you drive all of it. After a shortcut, go back to where you left the road.",
          "Select moves the camera. Start opens the menu, but the race goes on.",
        ],
      },
      { title: "Villagers", lines: ["[[person:lola]] is the fastest of them. Nobody is quite as fast as you can be."] },
      { title: "If your game closes", lines: ["Your cart stands still and the clock runs on. Open the Rooms tab and tap Go back to drive on from there."] },
    ],
    { facts: [{ label: "Where", value: "[[place:lola]]" }] },
  ),
  guide(
    "peachy-dash",
    GAMES,
    "Peachy Dash",
    "Run and jump across the farm hills",
    menuIcon("peachy-dash"),
    [
      {
        lines: [
          `Peachy Dash is raced in a [[how:rooms|room]], by ${B.rooms.minPlayers} to ${B.rooms.maxPlayers}, all at once. Run right to the arch: the lowest time wins. It takes about a minute without a mistake.`,
          "The others are see-through. Nobody can touch anybody, and what you squash or break is only gone for you.",
          `Once somebody has finished, the others have ${B.dash.finishSeconds} seconds. No race lasts longer than ${B.dash.raceSeconds / 60} minutes.`,
        ],
      },
      {
        title: "Moving",
        lines: [
          "Left and right run, and you get faster the longer you keep going. A jumps, higher the longer you hold it.",
          "B in the air slams you down. It breaks crates, and there may be a way under them.",
        ],
      },
      {
        title: "Dangers",
        lines: [
          "Beetles and crows hurt you, but land on one and it's squashed, and you bounce. Hold A to bounce higher.",
          "Rolling hay bales and thorns always hurt. So does falling down a pit.",
          "Hurt, you go back to your last checkpoint. There are three. For a moment nothing can hurt you there, and everything is back as it was.",
        ],
      },
      { title: "Villagers", lines: ["[[person:lola]] is the fastest of them. Everyone slips now and then."] },
    ],
    { facts: [{ label: "Where", value: "[[place:lola]]" }] },
  ),
  guide(
    "garden-snakes",
    GAMES,
    "Garden Snakes",
    "Eat crops, grow long, and don't crash",
    menuIcon("garden-snakes"),
    [
      {
        lines: [
          `Garden Snakes is played in a [[how:rooms|room]], by ${B.rooms.minPlayers} to ${B.rooms.maxPlayers}, all at once in one field. It has no end: play for as long as you like. It's over when the host ends it.`,
          `You start ${B.snakes.startLength} long, and every crop you eat brings 1 more, whatever it is. The board shows the three longest, and you.`,
          "Friends can come in at any time with the room's code. When the room is full, someone from town makes room.",
        ],
      },
      {
        title: "Moving",
        lines: [
          "Put a finger down on the left and a stick appears under it. Your snake goes where you point, and straight on when you let go.",
          "Put a finger down on the right, or a second finger anywhere, and hold it to boost.",
          `Boosting makes you ${B.snakes.boost} times as fast and costs ${B.snakes.boostCost} length a second, left behind you as crops. You can't boost at ${B.snakes.startLength} or less.`,
          "On a computer, use the arrow keys or the mouse, and Space or the mouse button to boost.",
        ],
      },
      {
        title: "Crashing",
        lines: [
          "You crash when your head touches another snake or the hedge. Your own body never hurts you. When two heads meet, you both crash.",
          `${B.snakes.dropped * 100}% of a crashed snake's length is left as crops, for anyone who gets there.`,
          `You start again at ${B.snakes.startLength}, and for ${B.snakes.safeSeconds} seconds you blink and nothing can happen to you.`,
        ],
      },
      { title: "Villagers", lines: ["[[person:lola]] looks the farthest ahead and hardly ever slips. The others get caught out more."] },
      {
        title: "If a phone goes away",
        lines: [
          `After ${B.snakes.goneSeconds} seconds your snake turns into crops. Come back to the room and play again.`,
          `When it's the host's, everyone stops and waits. If it isn't back in ${B.snakes.hostSeconds} seconds, the game ends.`,
        ],
      },
    ],
    { facts: [{ label: "Where", value: "[[place:lola]]" }] },
  ),
  guide("solitaire", GAMES, "Solitaire", "A free card game that pays a little", menuIcon("solitaire"), [
    {
      lines: [
        `It's in The Crossroads, under Miscellaneous. A game costs nothing, and every win pays ${peachies(B.solitaire.winGold)}. A win only pays with the internet: without it you play just for fun.`,
        "Every game dealt can be won, if you find the way. Hint shows you the next move of one that works.",
      ],
    },
    {
      title: "The rules",
      lines: [
        "Each suit has its animal: dogs for hearts, hens for diamonds, pigs for clubs and cows for spades.",
        "The cards are dealt in seven columns. Build columns down in turns of red and black, and each suit up from ace to king. Only a king can fill an empty column.",
        "The deck turns one card at a time, as often as you like, and you can undo as far back as you like.",
        "Drag a card where it goes, or tap it and then tap the place. Tap it twice to send it to its suit's pile.",
        "Once every card on the table is face up you've won, and the rest goes up by itself. An unfinished game waits for you.",
      ],
    },
  ]),
  guide("dice-and-life", GAMES, "Dice and Life Counter", "For your own tabletop games", menuIcon("life-counter"), [
    { title: "Dice", lines: [`Dice with ${B.misc.dice.map(num).join(", ").replace(/, ([^,]*)$/, " and $1")} sides. Every side is as likely, and a d2 says Heads or Tails. The last ${B.misc.rollsShown} rolls stay up. Nothing in your farm depends on them.`] },
    { title: "The Life Counter", lines: [`For one player it starts at ${B.misc.lifeStart} and goes up or down by one, or by ${BIG_STEPS}. It can go below zero.`, "Your total stays until you tap Reset, even if you close the game."] },
    {
      title: "For two or four players",
      lines: [
        `Each table fills the screen, with a panel facing each player. A line under each number shows which way up it is. It first asks what everyone starts at: ${B.misc.tableLifeChoices.join(", ").replace(/, ([^,]*)$/, " or $1")}. ${B.misc.tableLifeStart[2]} is chosen for two players and ${B.misc.tableLifeStart[4]} for four.`,
        "Tap the plus or minus half of your panel to change your total by one. Exit keeps the totals for later, and Reset starts everyone again.",
      ],
    },
  ]),
];
