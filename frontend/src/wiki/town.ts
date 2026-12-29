import { balance } from "@shared/balance";
import { findsOf } from "@shared/chance";
import { priceOf } from "@shared/selling";
import { BOSSES } from "@shared/bosses";
import { MOVE_NAMES, MONSTER_MOVES, type MoveId, hitChance, monsterStats } from "@shared/combat";
import { DUNGEON, monsterHealth } from "@shared/delving";
import { CROPS } from "@shared/crops";
import { FISH_BY_RARITY, RARITIES, isFish } from "@shared/fish";
import { type ItemId, itemName } from "@shared/items";
import { peachies } from "@shared/money";
import { POND } from "@shared/ponds";
import { stageName } from "@shared/stages";
import { RESIDENTS, type Resident, TOWNSPEOPLE } from "@shared/townspeople";
import { CLOTHES } from "@shared/avatar";
import { BREWCE } from "../brewce";
import { TAYLOR } from "../taylor";
import { toolsOf } from "@shared/tools";
import { TUNNEL } from "@shared/tunnels";
import type { MonsterId } from "@shared/types";
import { WOODLAND } from "@shared/woodlands";
import { BONNIE } from "../community";
import { BUDDY } from "../guilds";
import { ENEMIES, enemyIcon, fieldIcon, menuIcon, personIcon, shopIcon } from "../icons";
import { months } from "../itemInfo";
import { LOLA } from "../casino";
import { PAGES, TOWN_BIOS, type Page } from "../menus";
import { PAIGE } from "../paige";
import { RARITY_NAME, withA } from "../rarity";
import { SHOPKEEPERS, type ShopId } from "../shopkeepers";
import { personName } from "../townspeople";
import { TOOL_SHOP } from "./items";
import { BUILDINGS, type Building } from "./recipes";
import { type Line, type Part, type Row, type WikiPage, costText, num, upTo } from "./text";

// Pages for the townspeople, the places and the monsters, docs/design/library.md (LIB-6, LIB-8).

const B = balance;

/** The page of the game each townsperson is on. */
const AT: Record<Resident, Page> = { brewce: "brewce", taylor: "taylor", gill: "gill", rocky: "rocky", petunia: "petunia", marnie: "marnie", bonnie: "community", walter: "walter", daisy: "daisy", lola: "lola", buddy: "guilds", paige: "library" };
const DOES: Record<Resident, string> = {
  brewce: BREWCE.menuLine,
  taylor: TAYLOR.menuLine,
  gill: SHOPKEEPERS.gill.tagline,
  rocky: SHOPKEEPERS.rocky.tagline,
  petunia: SHOPKEEPERS.petunia.tagline,
  marnie: SHOPKEEPERS.marnie.tagline,
  bonnie: BONNIE.menuLine,
  walter: SHOPKEEPERS.walter.tagline,
  daisy: SHOPKEEPERS.daisy.tagline,
  lola: LOLA.menuLine,
  buddy: BUDDY.menuLine,
  paige: PAIGE.menuLine,
};
const nameOf = (id: Resident): string => (id === "brewce" ? BREWCE.name : id === "taylor" ? TAYLOR.name : personName(id));
const isShop = (id: Resident): id is ShopId => id in SHOPKEEPERS;

/** What someone who isn't a shop does, in full. */
const JOB: Partial<Record<Resident, Line[]>> = {
  brewce: ["Sells alchemy stands, for [[how:alchemy|brewing potions]], and the magic table, for [[how:magic|scrolls and enchanting]]. He buys potions, scrolls and runes, and posts no jobs."],
  taylor: [`Sells [[how:clothes|clothes]], every piece for ${peachies(B.shops.clothesPrice)}. Taylor buys them too, for ${peachies(priceOf("overalls")!)} a piece, and posts no jobs.`],
  bonnie: ["Runs [[how:town-goal|the weekly town goal]] and mails the medals."],
  lola: ["Runs the casino, with [[how:slots]], [[how:blackjack]], [[how:hay-there]], and three free games for one: [[how:tug-of-war]], [[how:dig-site]] and [[how:chop-chop]].", "Her Rooms tab is for playing [[how:golf]], [[how:chess]], [[how:carrom]], [[how:poker]], [[how:mexican-train]], [[how:peachy-cart]], [[how:peachy-dash]] and [[how:garden-snakes]] with friends and people from town: see [[how:rooms]]."],
  buddy: ["Looks after the [[how:guilds|guilds]]."],
  paige: ["Looks after this library."],
};

const sells = (id: ShopId): Row[] => {
  const kind = (Object.keys(TOOL_SHOP) as (keyof typeof TOOL_SHOP)[]).find((k) => TOOL_SHOP[k] === id)!;
  const tools = toolsOf(kind)
    .filter((t) => t.price !== null)
    .map((t) => ({ id: `item:${t.itemId}`, note: t.price === 0 ? "free, until you have it" : peachies(t.price!) }));
  if (id === "marnie") return [...tools, ...toolsOf("armor").filter((t) => t.price !== null).map((t) => ({ id: `item:${t.itemId}`, note: peachies(t.price!) }))]; // TOWN-7
  if (id === "petunia") return [...tools, ...CROPS.map((c) => ({ id: `item:${c.seed}`, note: `${peachies(B.shops.seedPrice)}, in ${months(c)}` }))];
  if (id === "daisy") return [...tools, { id: "item:feed", note: peachies(B.shops.feedPrice) }];
  return tools;
};

/** Gill's prices go by rarity, so a table says it better than every fish. */
const buys = (id: ShopId | "brewce"): Part =>
  id === "gill"
    ? {
        title: "Buys",
        table: { head: ["Any fish that's", "Pays"], rows: RARITIES.map((r) => [`[[how:fish-rarity|${RARITY_NAME[r]}]]`, peachies(B.shops.buys.gill[FISH_BY_RARITY[r][0]!])]) },
        rows: Object.entries(B.shops.buys.gill).filter(([item]) => !isFish(item)).map(([item, price]) => ({ id: `item:${item}`, note: peachies(price) })),
      }
    : { title: "Buys", rows: Object.entries(B.shops.buys[id]).map(([item, price]) => ({ id: `item:${item}`, note: peachies(price) })) };

export const PEOPLE_PAGES: readonly WikiPage[] = RESIDENTS.map((id) => ({
  id: `person:${id}`,
  section: "people",
  group: "Townspeople",
  title: nameOf(id),
  about: DOES[id],
  icon: personIcon(id),
  facts: [
    { label: "Find them at", value: `[[place:${id}]]` },
    ...((TOWNSPEOPLE as readonly Resident[]).includes(id) ? [{ label: "Hearts", value: `Up to ${B.jobs.maxHearts}, from [[how:jobs|jobs]]` }] : []),
  ],
  parts: [
    { title: "Who they are", lines: [TOWN_BIOS[id]!] },
    ...(JOB[id] ? [{ title: "What they do", lines: JOB[id] }] : []),
    ...(id === "walter" ? [{ title: "Builds", rows: BUILDINGS.filter((b) => !b.seller).map((b) => ({ id: `place:${b.id}` })) }] : []),
    ...(id === "brewce" ? [{ title: "Sells", rows: BUILDINGS.filter((b) => b.seller).map((b) => ({ id: `place:${b.id}` })) }] : []),
    ...(id === "taylor" ? [{ title: "Sells", rows: CLOTHES.filter((w) => w.set).map((w) => ({ id: `item:${w.id}`, note: peachies(B.shops.clothesPrice) })) }] : []),
    ...(id === "daisy"
      ? [
          {
            title: "Animals",
            table: { head: ["Animal", "Costs", "Needs room in"], rows: [["[[animal:cow]]", peachies(B.animals.cowPrice), "[[place:barns]]"], ["[[animal:chicken]]", peachies(B.animals.chickenPrice), "[[place:coops]]"], ["[[animal:cavalier]]", peachies(B.animals.cavalierPrice), "[[place:dogs]]"]] },
          },
        ]
      : []),
    ...(id === "brewce" ? [buys(id), { lines: ["Prices never change. [[how:selling]] says how a sale works."] }] : []),
    ...(isShop(id) ? [{ title: "Sells", rows: sells(id) }, buys(id), { lines: ["Prices never change. [[how:selling]] says how a sale works."] }] : []),
  ],
}));

// ---- Places

const TOWN_PLACES: readonly WikiPage[] = [
  ...RESIDENTS.map((id): WikiPage => ({
    id: `place:${id}`,
    section: "places",
    group: "Peachyville",
    title: PAGES[AT[id]].name,
    about: PAGES[AT[id]].tagline!,
    icon: shopIcon(id),
    facts: [{ label: "Who's there", value: `[[person:${id}]]` }],
    parts: [{ lines: JOB[id] ?? [`A shop. [[person:${id}|${nameOf(id)}'s page]] lists everything it sells and buys, with every price.`] }],
  })),
  {
    id: "place:news",
    section: "places",
    group: "Peachyville",
    title: PAGES.news.name,
    about: PAGES.news.tagline!,
    icon: PAGES.news.iconSrc,
    facts: [],
    parts: [{ lines: ["Shows this month's [[how:blessings|blessing]], up to " + `${B.jobs.onBoard} [[how:jobs|jobs]] from the townspeople, and what's new in the game.`] }],
  },
];

const OUTSIDE: readonly WikiPage[] = [
  {
    id: "place:pond",
    section: "places",
    group: "Out and about",
    title: POND.name,
    about: "Where you fish, all year",
    icon: menuIcon("fishing"),
    facts: [{ label: "Bring", value: "[[item:fishing-pole|A Fishing pole]]" }, { label: "Trains", value: "[[how:skills|Fishing]]" }],
    parts: [{ lines: ["[[how:fishing]] explains a cast. [[how:fish-rarity]] lists every fish and when it's here.", "It has no stages: every cast is the same as any other."] }],
  },
  {
    id: "place:tunnel",
    section: "places",
    group: "Out and about",
    title: TUNNEL.name,
    about: "The mine, open all year",
    icon: menuIcon("mining"),
    facts: [{ label: "Bring", value: "[[item:pickaxe|A Pickaxe]]" }, { label: "Trains", value: "[[how:skills|Mining]]" }],
    parts: [
      { lines: ["[[how:mining]] explains a swing, and [[how:stages]] the way down."] },
      { title: "What's in it", rows: findsOf("mining").map((d) => ({ id: `item:${d.itemId}`, note: `from stage ${stageName(d.from)}` })) },
      { title: "Who's in it", rows: BOSSES.map((b) => ({ id: `monster:${b.id}`, note: `stage ${B.bosses[b.id].stage}` })) },
    ],
  },
  {
    id: "place:woodland",
    section: "places",
    group: "Out and about",
    title: WOODLAND.name,
    about: "Where you forage, all year",
    icon: menuIcon("foraging"),
    facts: [{ label: "Bring", value: "[[item:axe|An Axe]]" }, { label: "Trains", value: "[[how:skills|Foraging]]" }],
    parts: [
      { lines: ["[[how:foraging]] explains a go, and [[how:stages]] the way in."] },
      { title: "What's in it", rows: findsOf("foraging").map((d) => ({ id: `item:${d.itemId}`, note: `from stage ${stageName(d.from)}` })) },
    ],
  },
  {
    id: "place:delving",
    section: "places",
    group: "Out and about",
    beta: true,
    title: DUNGEON.name,
    about: "The dungeon, open all year",
    icon: menuIcon("delving"),
    facts: [{ label: "Bring", value: "[[item:sword|A Sword]] and [[item:stone-armor|Armor]]" }, { label: "Trains", value: "[[how:skills|Combat]]" }],
    parts: [{ lines: ["[[how:delving]] explains how it goes down, and [[how:fighting]] every roll of a fight."] }, { title: "Who's in it", rows: ENEMIES.map((e) => ({ id: `monster:${e}` })) }],
  },
];

/** What each building is for, its limits, and the guide to it. */
const BUILDING: Record<Building["id"], { about: string; icon: string; lines: string[] }> = {
  barns: { about: "A home for cows", icon: menuIcon("barns"), lines: [`Each holds ${B.animals.perBuilding} [[animal:cow|cows]] and has one trough. [[how:animals]] explains feeding and milk.`] },
  coops: { about: "A home for chickens", icon: menuIcon("coops"), lines: [`Each holds ${B.animals.perBuilding} [[animal:chicken|chickens]] and has one trough. [[how:animals]] explains feeding and eggs.`] },
  dogs: { about: "A home for Cavaliers", icon: menuIcon("kennels"), lines: [`Each holds ${B.animals.perBuilding} [[animal:cavalier|dogs]] and has one trough. [[how:dogs]] explains their adventures.`] },
  workbench: { about: "Makes tools and armor", icon: menuIcon("workbench"), lines: ["[[how:crafting]] explains it. The Recipes section lists everything it makes."] },
  kitchen: { about: "Makes food and coffee", icon: menuIcon("kitchen"), lines: ["[[how:cooking]] explains it, and what eating does."] },
  smelters: { about: "Makes ingots, Glass and Coal", icon: menuIcon("smelters"), lines: ["Each one makes one thing a night. [[how:smelting]] explains it."] },
  creamery: { about: "Makes Mayonnaise, Cheese and Yogurt", icon: menuIcon("creamery"), lines: ["Each one makes one thing a night. [[how:creamery]] explains it."] },
  alchemy: { about: "Brews potions", icon: menuIcon("alchemy"), lines: ["Each stand brews one potion a night. [[how:alchemy]] explains it."] },
  "magic-table": { about: "Makes scrolls and enchants tools", icon: menuIcon("magic-table"), lines: ["[[how:magic]] explains both."] },
  aquarium: {
    about: "A tank for your favorite fish",
    icon: menuIcon("aquarium"),
    lines: [`It holds ${B.aquarium.capacity} fish of any kind, several of the same if you like. Adding one or taking it out is free.`,
      "Tap a fish as it swims by to see what it is, or to take it out. Guildmates can visit your tank from your page in the [[how:guilds|guild]], but only to look.", "Fish in it never need feeding and never die. They aren't in your Bag, so they can't be sold or cooked until you take them out."],
  },
  bonfire: { about: "A fire to watch at night", icon: menuIcon("bonfire"), lines: ["It's only to look at. It never goes out and needs no more wood."] },
};
/** How many of the next ones the price table shows. */
const SHOWN = 5;
const times = (cost: Building["cost"], by: number) => Object.fromEntries(Object.entries(cost).map(([id, x]) => [id, x * by])) as Building["cost"];

const FARM: readonly WikiPage[] = [
  {
    id: "place:plots",
    section: "places",
    group: "Your farm",
    title: PAGES.plots.name,
    about: "Where your crops grow",
    icon: fieldIcon("soil"),
    facts: [{ label: "The first", value: "Free" }],
    parts: [{ lines: ["[[how:plots]] has the prices, and [[how:farming]] explains growing."] }],
  },
  ...BUILDINGS.map((b): WikiPage => {
    const { about, icon, lines } = BUILDING[b.id];
    return {
      id: `place:${b.id}`,
      section: "places",
      group: "Your farm",
      title: PAGES[b.id].name,
      about,
      icon,
      facts: [b.seller ? { label: "Sold by", value: `[[person:${b.seller}]]` } : { label: "Built by", value: "[[person:walter]]" }, { label: b.doubles ? "The first costs" : "Costs", value: costText(b.cost) }, { label: "You can have", value: b.doubles ? "As many as you like" : "One" }],
      parts: [
        { lines },
        ...(b.doubles
          ? [
              {
                title: "What the next one costs",
                lines: ["Each one costs twice what the one before it did."],
                table: {
                  head: ["", ...Object.keys(b.cost).map((id) => itemName(id as ItemId))],
                  rows: Array.from({ length: SHOWN }, (_, i) => [`No. ${i + 1}`, ...Object.values(times(b.cost, 2 ** i)).map((x) => num(x!))]),
                },
              },
            ]
          : []),
      ],
    };
  }),
];

export const PLACE_PAGES: readonly WikiPage[] = [...OUTSIDE, ...TOWN_PLACES, ...FARM];

// ---- Monsters

/** COMBAT-18: a monster's moves with its own damage added. */
const movesTable = (id: MonsterId | (typeof BOSSES)[number]["id"], bonus: number): Part => ({
  title: "Its moves",
  lines: ["On its turn it uses the strong one if that's ready, and the weak one if not."],
  table: {
    head: ["Move", "Damage", "Ready"],
    rows: MONSTER_MOVES[id].map((m: MoveId) => {
      const move = B.combat.moves[m];
      return [MOVE_NAMES[m], `${1 + move.damageBonus + bonus} to ${move.damageDie + move.damageBonus + bonus}`, move.rechargeDie ? `On a 1 on a d${move.rechargeDie}, ${upTo(100 / move.rechargeDie, 1)}% of turns` : "Always"];
    }),
  },
});

/** BOSS-1: what each one is. The user's. */
const KIND: Record<(typeof BOSSES)[number]["id"], string> = {
  "hissy-fitz": "Medusa",
  "rusty-hinges": "Iron golem",
  scorchibald: "Red dragon",
  "seymour-lots": "Cyclops",
  "sir-mortimer-gloom": "Death knight",
  "count-snackula": "Vampire",
  "tara-rasque": "The Tarasque of French legend",
  lichard: "Lich",
};
const ENEMY_NAMES: Record<MonsterId, string> = { rattlebones: "Rattlebones", "pond-serpent": "Pond Serpent", sasquatch: "Sasquatch" };
const DROPS: Record<MonsterId, ItemId> = { rattlebones: "bone", "pond-serpent": "serpent-scale", sasquatch: "tuft-of-fur" };
/** The dungeon stages a monster's table shows. */
const DEPTHS = [1, 5, 10, 20, 30, 50, 75, 100];

const bossPage = (b: (typeof BOSSES)[number]): WikiPage => {
  const s = B.bosses[b.id];
  const guards = findsOf("mining").find((d) => d.from === s.stage + 1)!;
  const { level: yours, combat: level, tier } = B.workedOut.bossReady[b.id];
  const sword = toolsOf("sword").find((t) => t.tier === tier)!;
  const armor = toolsOf("armor").find((t) => t.tier === tier)!;
  const wins = B.workedOut.bossWins;
  return {
    id: `monster:${b.id}`,
    section: "monsters",
    group: "The mine's bosses",
    title: b.name,
    about: `Stage ${s.stage} of the mine, ${s.health} health`,
    icon: enemyIcon(`${b.id}-1`),
    facts: [
      { label: "What it is", value: KIND[b.id] },
      { label: "Where", value: `Stage ${s.stage} of [[place:tunnel]]` },
      { label: "Health", value: num(s.health) },
      { label: "Offense", value: num(s.offense) },
      { label: "Defense", value: num(s.defense) },
      { label: "Initiative", value: num(s.initiative) },
      { label: "Armor", value: num(s.armor) },
      { label: "Drops", value: `[[item:${b.drop}]], every time` },
      { label: "Guards", value: `[[item:${guards.itemId}]], from stage ${guards.from}` },
    ],
    parts: [
      {
        title: "Are you ready?",
        lines: [
          `${b.name} is a fair fight at level ${yours}, with Combat level ${level}, [[item:${sword.itemId}|${withA(itemName(sword.itemId))}]] and [[item:${armor.itemId}]]. With full health and energy and no food, that wins about ${wins.ready} fights in 100.`,
          `With both levels one lower it's about ${wins.behind}, and one higher about ${wins.ahead}. [[how:cooking|Food]] helps in any of them. Losing costs you only the rest of the day.`,
        ],
      },
      movesTable(b.id, s.damageBonus),
      {
        title: "Your chance to hit it",
        lines: [
          `${B.combat.baseHit}% + your Combat level + your Sword's bonus − its ${s.defense} defense.`,
          `With Combat level ${level} and [[item:${sword.itemId}|${withA(itemName(sword.itemId))}]]: ${B.combat.baseHit} + ${level} + ${sword.attackBonus} − ${s.defense} = ${hitChance(level, sword.attackBonus, s.defense)}%.`,
        ],
      },
      {
        title: "Its chance to hit you",
        lines: [`${B.combat.baseHit}% + its ${s.offense} offense − your Combat level. At Combat level ${level} that's ${hitChance(s.offense, 0, level)}%.`],
      },
      { lines: ["[[how:bosses]] says how a boss blocks the way, and [[how:fighting]] has every roll of a fight."] },
    ],
  };
};

const monsterPage = (id: MonsterId): WikiPage => {
  const m = B.combat.monsters[id];
  const at = (stage: number) => monsterStats(id, stage);
  return {
    id: `monster:${id}`,
    section: "monsters",
    group: DUNGEON.name,
    beta: true,
    title: ENEMY_NAMES[id],
    about: "On any stage of the dungeon",
    icon: enemyIcon(`${id}-1`),
    facts: [
      { label: "Where", value: "[[place:delving]]" },
      { label: "Shows up", value: `1 fight in ${ENEMIES.length}` },
      { label: "Drops", value: `[[item:${DROPS[id]}]], every time` },
    ],
    parts: [
      {
        title: "How strong it is",
        lines: [
          `It has ${monsterHealth(1)} health on stage ${stageName(1)} and ${B.delving.healthPerLevel} more each stage. Every ${B.delving.strongEvery}th stage it has ${B.delving.strongTimes} times as much.`,
          `Offense, defense and initiative go up by 1 every ${m.offenseEvery} stages, and its damage by 1 every ${m.damageEvery}. Its armor is ${m.armor}.`,
        ],
        table: { head: ["Stage", "Health", "Offense", "Defense", "Damage"], rows: DEPTHS.map((d) => [stageName(d), num(at(d).health), num(at(d).offense), num(at(d).defense), `+${at(d).damageBonus}`]) },
      },
      { ...movesTable(id, 0), lines: ["On its turn it uses the strong one if that's ready, and the weak one if not. The extra damage above is added to either."] },
      { lines: ["[[how:fighting]] has every roll of a fight, and [[how:delving]] the way down."] },
    ],
  };
};

export const MONSTER_PAGES: readonly WikiPage[] = [...BOSSES.map(bossPage), ...ENEMIES.map(monsterPage)];
