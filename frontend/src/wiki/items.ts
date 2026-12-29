import { STARTER_CLOTHES, clothesIn, clothesOf } from "@shared/avatar";
import { RESIDENTS } from "@shared/townspeople";
import { TOWN_LOOKS } from "../townLooks";
import { balance } from "@shared/balance";
import { BOSSES, bossAt } from "@shared/bosses";
import { findsAt, findsOf } from "@shared/chance";
import { stageAt, stageName } from "@shared/stages";
import { CROPS } from "@shared/crops";
import { FISH_SETS, type FishId, type Rarity, fishBiting, isFish, rarityOf, setOf } from "@shared/fish";
import { foodInfo, isDrink } from "@shared/food";
import { ITEMS, type ItemId } from "@shared/items";
import { peachies } from "@shared/money";
import { MONTH_NAMES } from "@shared/months";
import { TUNNELS } from "@shared/tunnels";
import { type Tool, type ToolKind, tierWord, toolInfo } from "@shared/tools";
import type { DiceSkill, Month } from "@shared/types";
import { runeOf, spellInfo } from "@shared/magic";
import { isWood, swapOf } from "@shared/swaps";
import { WOODLANDS } from "@shared/woodlands";
import { itemIcon } from "../icons";
import { CATEGORY_NAME, categoryOf, gainText, months, runeLine } from "../itemInfo";
import { RARITY_NAME, oddsText } from "../rarity";
import { type BuyerId, buyerOf, priceOf } from "@shared/selling";
import type { ShopId } from "../shopkeepers";
import { BUILDINGS, recipeFor, swapLine, usedIn } from "./recipes";
import { type Fact, type Line, type Part, type WikiPage, num, upTo } from "./text";

// A page for every item, docs/design/library.md (LIB-6, LIB-7), made from the shared lists.

const B = balance;

/** Who buys it and for how much, or null. */
export function buyer(id: ItemId): { who: BuyerId; price: number } | null {
  const who = buyerOf(id);
  return who && { who, price: priceOf(id)! };
}

/** Who gives or sells each tool; Marnie has Armor too. */
export const TOOL_SHOP: Partial<Record<ToolKind, ShopId>> = { "fishing-pole": "gill", pickaxe: "rocky", "watering-can": "petunia", axe: "walter", sword: "marnie", "milk-pail": "daisy" };
/** What each tool is for, and the page that explains it. */
const TOOL_FOR: Record<ToolKind, string> = {
  "fishing-pole": "Every cast at the pond uses it. [[how:fishing]] has the roll.",
  pickaxe: "Every swing in the mine uses it. [[how:mining]] has the roll.",
  axe: "Every go in the woods uses it. [[how:foraging]] has the roll.",
  "watering-can": "You plant and water with it. See [[how:farming]] and [[how:harvest]].",
  sword: "You can't attack without one. [[how:fighting]] has every roll.",
  "milk-pail": "You need one to milk cows, gather eggs and send dogs out. See [[how:animals]] and [[how:dogs]].",
  armor: "It takes damage off every hit you take. [[how:fighting]] has the sums.",
};
export const bonusFor = (t: Tool): string => ({ "fishing-pole": "chance of a bite", pickaxe: "chance of a find", axe: "chance of a find", "watering-can": "chance of a fruit", "milk-pail": "chance of milk, eggs and dog finds", sword: "chance to hit", armor: "" })[t.kind];

/** FISH-2, FISH-3: how often a catch is this one fish, in percent. */
export const oneFish = (rarity: Rarity): number => B.fishing.rarityOdds[rarity] / fishBiting(rarity, "sprong").length;
/** "1 in 5,000 catches". */
export const oneIn = (percent: number): string => `1 in ${num(Math.round(100 / percent))}`;

/** GATHER-5: a find's share when it opens, and where it's biggest. */
export const shareOf = (skill: DiceSkill, id: ItemId): { least: number; most: number; at: number } => {
  const share = (n: number) => findsAt(skill, stageAt(n)).find((f) => f.itemId === id)!.percent;
  const { from } = findsOf(skill).find((f) => f.itemId === id)!;
  const last = findsOf(skill).at(-1)!.from + 2 * B.gathering.climb; // nothing changes after that
  let at = from;
  for (let n = from; n <= last; n++) if (share(n) > share(at) && !(skill === "mining" && bossAt(n))) at = n;
  return { least: share(from), most: share(at), at };
};

/** GATHER-5: the stage a find is gone from, or null for one that stays. */
export function goneAt(skill: DiceSkill, id: ItemId): number | null {
  const { from } = findsOf(skill).find((f) => f.itemId === id)!;
  for (let n = from; n < from + 10 * B.gathering.climb; n++) if (!findsAt(skill, stageAt(n)).find((f) => f.itemId === id)!.open) return n;
  return null;
}

const mined = (skill: DiceSkill, id: ItemId): Line[] =>
  findsOf(skill)
    .filter((d) => d.itemId === id)
    .map(({ from }) => {
      const where = skill === "mining" ? "[[how:mining|Mining]] in [[place:tunnel]]" : "[[how:foraging|Foraging]] in [[place:woodland]]";
      const { least, most, at } = shareOf(skill, id);
      const gone = goneAt(skill, id);
      const until = gone ? ` There's none from stage ${stageName(gone)} on.` : "";
      return least === most ? `${where}: every find at first, and fewer the further you go.${until}` : `${where}, from stage ${stageName(from)}: ${least}% of finds there, and at most ${most}%, at stage ${stageName(at)}.${until}`;
    });

/** Can't be found for now (GATHER-11, GATHER-12). */
const gone = (id: ItemId) => TUNNELS.some((t) => t.uncut === id || t.jewel === id) || WOODLANDS.some((w) => w.discovery === id);
const DELVED: Partial<Record<ItemId, string>> = { bone: "rattlebones", "serpent-scale": "pond-serpent", "tuft-of-fur": "sasquatch" };

/** LIB-7: each way to get it, with its odds. */
function sources(id: ItemId): Line[] {
  const tool = toolInfo(id);
  const lines: Line[] = [...mined("mining", id), ...mined("foraging", id)];
  const rarity = rarityOf(id);
  if (rarity) {
    const set = setOf(id)!;
    const all = fishBiting(rarity, set === "core" ? "sprong" : set).length;
    lines.push(
      set === "core" ? "Caught at [[place:pond]], all year." : `Caught at [[place:pond]], only in ${MONTH_NAMES[set]}.`,
      `${oddsText(rarity)} of catches are ${RARITY_NAME[rarity]}. ${num(all)} ${RARITY_NAME[rarity]} fish are in the pond at a time, each as likely, so ${upTo(oneFish(rarity), 3)}% of catches ${set === "core" ? "" : `in ${MONTH_NAMES[set]} `}are this one: about ${oneIn(oneFish(rarity))}.`,
    );
  }
  if (id === "trout" || id === "stone" || id === "oak-wood") lines.push("A fed dog can bring one back: 1 in 3 of what dogs find. See [[how:dogs]].");
  if (tool) {
    const shop = TOOL_SHOP[tool.kind] ?? "marnie";
    if (tool.price === 0) lines.push(`[[person:${shop}]] gives you one free, if you haven't got it.`);
    else if (tool.price) lines.push(`[[person:${shop}]] sells it for ${peachies(tool.price)}.`);
  }
  const boss = BOSSES.find((b) => b.drop === id);
  if (boss) lines.push(`Dropped by [[monster:${boss.id}]] every time you win, on stage ${B.bosses[boss.id].stage} of the mine.`);
  if (DELVED[id]) lines.push({ beta: true, text: `Dropped by [[monster:${DELVED[id]}]] every time you win, in [[place:delving]].` }, { beta: false, text: "Can't be found for now." });
  const crop = CROPS.find((c) => c.id === id);
  if (crop) lines.push(`Grown from [[item:${crop.seed}]], planted in ${months(crop)}. A plant can give 1 a day: see [[how:harvest]].`);
  const seed = CROPS.find((c) => c.seed === id);
  if (seed) lines.push(`[[person:petunia]] sells them for ${peachies(B.shops.seedPrice)} each in ${months(seed)}.`);
  if (id === "feed") lines.push(`[[person:daisy]] sells it for ${peachies(B.shops.feedPrice)} each.`);
  if (id === "milk") lines.push("From a fed cow, once a day. See [[how:animals]].");
  if (id === "egg") lines.push("From a fed chicken, once a day. See [[how:animals]].");
  if (id === "gold") lines.push("Sell things to [[how:selling|the shops]], finish [[how:jobs|jobs]], or win at [[place:lola]] and [[how:solitaire]].");
  const wearer = clothesOf(id) && RESIDENTS.find((r) => (clothesIn(TOWN_LOOKS[r]) as string[]).includes(id));
  if (clothesOf(id)) lines.push(...((STARTER_CLOTHES as readonly string[]).includes(id) ? ["Every farmer starts with one."] : wearer ? [`[[person:${wearer}]] wears one.`] : []), clothesOf(id)!.set ? `[[person:taylor]] sells it all year for ${peachies(B.shops.clothesPrice)}.` : "Can't be found for now."); // AVATAR-27, TOWN-9
  if (gone(id)) lines.push("Can't be found for now. Keep any you have.");
  return lines;
}

function facts(id: ItemId): Fact[] {
  const tool = toolInfo(id);
  const food = foodInfo(id);
  const spell = spellInfo(id);
  const rarity = rarityOf(id);
  const sold = buyer(id);
  const plus = tool && (tool.kind === "sword" ? tool.attackBonus : tool.bonus);
  return [
    ...(rarity ? [{ label: "Rarity", value: `[[how:fish-rarity|${RARITY_NAME[rarity]}]]` }, { label: "Set", value: setOf(id) === "core" ? "Core" : MONTH_NAMES[setOf(id) as Month] }] : []),
    ...(tool ? [{ label: "Tier", value: `[[how:tools|${tierWord(tool.tier)}]]` }] : []),
    ...(tool?.energyPerGo ? [{ label: "Energy a use", value: num(tool.energyPerGo) }] : []),
    ...(tool && plus ? [{ label: "Adds", value: `+${plus}% ${bonusFor(tool)}` }] : []),
    ...(tool?.kind === "sword" ? [{ label: "Damage", value: `${1 + tool.damageBonus} to ${B.combat.swordDie + tool.damageBonus}` }] : []),
    ...(tool?.kind === "armor" ? [{ label: "Blocks", value: `${tool.armor} damage a hit` }] : []),
    ...(tool ? [{ label: "Lasts", value: tool.lasting ? "Forever" : `${num(tool.durability)} uses` }] : []),
    ...(spell ? [{ label: "Damage", value: `${1 + spell.damageBonus} to ${spell.damageDie + spell.damageBonus}, ${spell.type}` }, { label: "Casting it", value: `${num(spell.energy)} energy` }] : []),
    ...(food ? [{ label: isDrink(id) ? "Drinking one" : "Eating one", value: gainText(food) }] : []),
    ...(id === "gold" ? [] : [{ label: "Sells for", value: sold ? `${peachies(sold.price)}${tool ? " new" : ""}, to [[person:${sold.who}]]` : "Nobody buys it" }]),
  ];
}

const AT = { workbench: "at your [[place:workbench]]", kitchen: "in your [[place:kitchen]]", smelters: "in one of your [[place:smelters]]", creamery: "in your [[place:creamery]]", alchemy: "on one of your [[place:alchemy|alchemy stands]]", "magic-table": "at your [[place:magic-table]]" } as const;
/** How making it goes, by where. */
const HOW = {
  workbench: `Takes ${B.crafting.energy} energy. It always works, and it's ready at once. See [[how:crafting]].`,
  kitchen: `Takes ${B.kitchen.energy} energy. It always works, and it's ready at once. See [[how:cooking]].`,
  smelters: `Takes ${B.smelting.loadEnergy} energy to load and ${B.smelting.takeEnergy} to take out. It always works, and it's ready after a night's sleep. See [[how:smelting]].`,
  creamery: `Takes ${B.creamery.loadEnergy} energy to load and ${B.creamery.takeEnergy} to take out. It always works, and it's ready after a night's sleep. See [[how:creamery]].`,
  alchemy: `Takes ${B.alchemy.loadEnergy} energy to load and ${B.alchemy.takeEnergy} to take out. It always works, and it's ready after a night's sleep. See [[how:alchemy]].`,
  "wood-planks": "Takes no energy, always works, and makes as many as you like at once. See [[how:crafting]].",
  "magic-table": `Takes ${B.magic.energy} energy. It always works, and it's ready at once. See [[how:magic]].`,
} as const;

function parts(id: ItemId): Part[] {
  const tool = toolInfo(id);
  const recipe = recipeFor(id);
  const from = sources(id);
  const uses = usedIn(id);
  const built = BUILDINGS.filter((b) => b.cost[id]);
  const crop = CROPS.find((c) => c.seed === id);
  const what: Line[] = [
    ...(tool ? [TOOL_FOR[tool.kind]] : []),
    ...(foodInfo(id) ? ["It never takes you past your maximum. In a battle it uses your turn. See [[how:cooking]]."] : []),
    ...(spellInfo(id) ? ["Cast it in a battle, with the Item button. It's used up, hit or miss. See [[how:magic]]."] : []),
    ...(runeOf(id) ? [`Goes on a tool at your [[place:magic-table]]. ${runeLine(runeOf(id)!)}. See [[how:magic]].`] : []),
    ...(clothesOf(id) ? ["Put it on in your [[place:profile]], under Wardrobe, in any color: see [[how:clothes]]. It's only for looks. The last one of something you're wearing stays in your Bag."] : []),
    ...(isFish(id) ? ["It can live in your [[place:aquarium]]."] : []),
    ...(id === "feed" ? [`${B.animals.troughFeed} fills a trough, which feeds everyone in that barn, coop or kennel for a day.`] : []),
    ...(id === "gold" ? ["Money. You spend it at the shops, on Walter's buildings and Brewce's magic, on plots and animals, and at the casino."] : []),
    ...(crop ? [`Plant one in a plot with your [[item:watering-can|Watering can]], and it grows [[item:${crop.id}|${crop.name}]]. See [[how:farming]].`] : []),
    ...(isWood(id) ? [`Saw it into [[item:wood-planks]] at your [[place:workbench]], one plank each.`] : []),
    ...(id === "wood-planks" || id === "stone" ? ["Townspeople ask for it in [[how:jobs|jobs]], and it's what [[how:town-goal|the town goal]] collects."] : []),
  ];
  return [
    ...(what.length ? [{ title: "What it's for", lines: what }] : []),
    ...(from.length ? [{ title: "Where to get it", lines: from }] : []),
    ...(recipe
      ? [
          {
            title: from.length ? "Or make it" : "How it's made",
            lines: [`Made ${AT[recipe.at]}, from:`],
            rows: Object.entries(recipe.needs).map(([need, n]) => ({ id: `item:${need}`, note: `×${n}` })),
          },
          { lines: [HOW[id === "wood-planks" ? id : recipe.at], ...(swapLine(recipe) ? [swapLine(recipe)!] : [])] },
        ]
      : []),
    ...(uses.length ? [{ title: "Makes", rows: uses.map((r) => ({ id: `item:${r.makes}`, note: r.needs[id] ? `takes ${r.needs[id]}` : `takes ${r.needs[swapOf(r.makes)!.item]}` })) }] : []),
    ...(built.length ? [{ title: "Builds", rows: built.map((b) => ({ id: `place:${b.id}`, note: `${b.doubles ? "from " : "takes "}${num(b.cost[id]!)}` })) }] : []),
  ];
}

const about = (id: ItemId): string => {
  const tool = toolInfo(id);
  const rarity = rarityOf(id);
  const sold = buyer(id);
  if (id === "gold") return "Money";
  if (tool) return `${CATEGORY_NAME.tools}, ${tool.lasting ? "never wears out" : `lasts ${num(tool.durability)} uses`}`;
  return `${rarity ? RARITY_NAME[rarity] : CATEGORY_NAME[categoryOf(id)!]}${sold ? `, sells for ${peachies(sold.price)}` : ""}`;
};

/** Medals have no top tier, so one page has them all (ITEM-1). */
const MEDALS: WikiPage = {
  id: "item:medals",
  section: "items",
  group: CATEGORY_NAME.medals,
  title: "Community Medals",
  about: "For the week's three biggest givers",
  icon: itemIcon("gold-medal-1"),
  facts: [{ label: "Sells for", value: "Nobody buys them" }],
  parts: [
    {
      title: "Where to get them",
      lines: [
        "When the town meets its weekly goal, whoever gave the most gets a gold one, the second a silver and the third a bronze. [[person:bonnie]] sends them by mail.",
        "A medal's tier is the round the town is on, and a round is one goal for each item. See [[how:town-goal]].",
      ],
    },
  ],
};

export const ITEM_PAGES: readonly WikiPage[] = [
  ...ITEMS.map(({ id, name }): WikiPage => ({ id: `item:${id}`, section: "items", group: id === "gold" ? "Money" : CATEGORY_NAME[categoryOf(id)!], title: name, about: about(id), icon: itemIcon(id), facts: facts(id), parts: parts(id) })),
  MEDALS,
];

/** FISH-6: the fish of a rarity in a set, as links. */
export const fishOf = (set: keyof typeof FISH_SETS, rarity: Rarity): string => (FISH_SETS[set][rarity] as readonly FishId[]).map((id) => `[[item:${id}]]`).join(", ");
