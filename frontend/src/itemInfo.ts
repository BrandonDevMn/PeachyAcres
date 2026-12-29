import { CROPS, type Crop } from "@shared/crops";
import { dairyOf } from "@shared/creameries";
import { foodInfo, isDrink } from "@shared/food";
import { RARITY_NAME } from "./rarity";
import { isFish, rarityOf, setOf } from "@shared/fish";
import { SMELTS } from "@shared/smelting";
import { type BagItemId, type ItemId, itemName, medalOf } from "@shared/items";
import { BOSSES } from "@shared/bosses";
import { DUNGEON } from "@shared/delving";
import { POND } from "@shared/ponds";
import { STARTER_CLOTHES, clothesOf } from "@shared/avatar";
import { balance } from "@shared/balance";
import { findsOf } from "@shared/chance";
import { isWood } from "@shared/swaps";
import { type RuneId, type Spell, enchanted, runeKind, runeOf, spellInfo } from "@shared/magic";
import { potionOf } from "@shared/alchemy";
import { type Tool, type ToolKind, runeNumbers, toolInfo } from "@shared/tools";
import { stageName } from "@shared/stages";
import type { Month } from "@shared/types";
import { TUNNEL, TUNNELS } from "@shared/tunnels";
import { WOODLAND, WOODLANDS } from "@shared/woodlands";
import { MONTH_NAMES } from "./calendar";

// What the Bag says about an item, docs/ux/bag-and-you.md (BAG-4). Everything
// here comes from the shared lists (ponds, tunnels, crops); nothing is made up. Prices are
// in inventory.ts (priceOf).

export const CATEGORIES = ["tools", "fish", "stone", "woods", "seeds", "crops", "animals", "food", "magic", "clothes", "keepsakes", "medals"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_NAME: Record<Category | "all", string> = {
  all: "All",
  tools: "Tools",
  fish: "Fish",
  stone: "Stone and jewels",
  woods: "Wood and finds",
  keepsakes: "Keepsakes",
  seeds: "Seeds",
  crops: "Crops",
  medals: "Medals", // docs/design/community.md
  animals: "Animals", // docs/design/animals.md
  food: "Food", // docs/design/kitchen.md
  clothes: "Clothes", // docs/ux/avatar.md (AVATAR-28)
  magic: "Magic", // docs/design/alchemy.md and magic.md
};

const TOOLS: Record<ToolKind, string> = {
  "fishing-pole": "From Gill Netter",
  pickaxe: "From Rocky Rhodes",
  "watering-can": "From Petunia Potts",
  axe: "From Walter Wall",
  sword: "From Marnie Trinkett", // docs/design/town.md
  "milk-pail": "From Daisy Grazer", // docs/design/animals.md
  armor: "From Marnie Trinkett", // TOWN-7
};

/** What a tool does, in a short line for its shop (TOWNUI-4). */
export function toolLine(tool: Tool): string {
  const plus = (what: string) => (tool.bonus ? [`+${tool.bonus}% ${what}`] : []);
  const lines: Record<Tool["kind"], string[]> = {
    "fishing-pole": [`${tool.energyPerGo} energy a try`, ...plus("chance")],
    pickaxe: [`${tool.energyPerGo} energy a try`, ...plus("chance")],
    axe: [`${tool.energyPerGo} energy a try`, ...plus("chance")],
    "watering-can": [`${tool.energyPerGo} energy a crop`, ...plus("chance of a fruit")],
    sword: [`Hits for ${1 + tool.damageBonus} to ${balance.combat.swordDie + tool.damageBonus}`, ...(tool.attackBonus ? [`+${tool.attackBonus}% to hit`] : []), `${tool.energyPerGo} energy an attack`],
    armor: [`Blocks ${tool.armor} damage a hit`],
    "milk-pail": [`${tool.energyPerGo} energy an animal or dog`, ...plus("milk, eggs and dog finds")],
  };
  return [...lines[tool.kind], tool.lasting ? "never wears out" : `lasts ${tool.durability.toLocaleString("en-US")} uses`].join(", ");
}
/** COOK-4: "+3 health, +5 energy". What it adds nothing to is left out. */
export const gainText = (g: { health: number; energy: number }) => [g.health && `+${g.health} health`, g.energy && `+${g.energy} energy`].filter(Boolean).join(", ");

/** COMBAT-19: "1 to 6 fire damage, 60 energy to cast". */
export const spellLine = (s: Spell): string => `${1 + s.damageBonus} to ${s.damageDie + s.damageBonus} ${s.type} damage, ${s.energy} energy to cast`;

/** "Efficiency 1". */
export const runeName = (rune: RuneId): string => itemName(rune).replace(/ Rune$/, "");
/** MAGIC-4: what a rune does on any tool: "25% less energy a use". */
export const runeLine = (rune: RuneId): string => {
  const { energyOff, luck, wearOff, xpTimes, element, damage, block } = runeNumbers(rune);
  const kind = runeKind(rune);
  if (kind === "efficiency") return `${energyOff}% less energy a use`;
  if (kind === "luck") return `+${luck}% chance, or to hit with a Sword`;
  if (kind === "wisdom") return `${xpTimes} times the XP`;
  if (element) return `Sword: +${damage} damage, all of it ${element}. Armor: blocks ${block} more ${element} damage`;
  return `Lasts ${(100 / (100 - wearOff)).toLocaleString("en-US", { maximumFractionDigits: 1 })} times as long`;
};
/** What it does on this very tool: "37 energy a use instead of 50". */
export function runeOn(rune: RuneId, itemId: string): string {
  const plain = toolInfo(itemId)!;
  const tool = enchanted(itemId, rune)!;
  const n = (x: number) => x.toLocaleString("en-US");
  const kind = runeKind(rune);
  if (kind === "efficiency") return `${n(tool.energyPerGo)} energy a use instead of ${n(plain.energyPerGo)}`;
  if (kind === "luck") return plain.kind === "sword" ? `+${tool.attackBonus}% to hit instead of +${plain.attackBonus}%` : `+${tool.bonus}% chance instead of +${plain.bonus}%`;
  if (kind === "wisdom") {
    const xp = plain.kind === "watering-can" ? balance.skills.xpPerWatering : balance.skills.xpPerTry;
    return `${xp * tool.xpTimes} XP a ${plain.kind === "watering-can" ? "crop watered" : plain.kind === "armor" ? "hit taken" : "use"} instead of ${xp}`;
  }
  if (tool.element) return plain.kind === "armor" ? `Blocks ${plain.armor + tool.elementBlock} ${tool.element} damage a hit instead of ${plain.armor}` : `Hits for ${1 + tool.damageBonus} to ${balance.combat.swordDie + tool.damageBonus} ${tool.element} damage instead of ${1 + plain.damageBonus} to ${balance.combat.swordDie + plain.damageBonus}`;
  return `${n(tool.durability)} uses when new instead of ${n(plain.durability)}`;
}

/** What alchemy and magic use and make. */
const isMagic = (id: BagItemId) => id === "glass-bottle" || id === "paper" || potionOf(id) !== null || spellInfo(id) !== null || runeOf(id) !== null;

/** Battle drops, docs/design/combat.md and 040-marnie-mckeepsake.md. */
const KEEPSAKES: Partial<Record<ItemId, string>> = {
  bone: `From Rattlebones, in ${DUNGEON.name}`,
  "serpent-scale": `From the Pond Serpent, in ${DUNGEON.name}`,
  "tuft-of-fur": `From Sasquatch, in ${DUNGEON.name}`,
  ...Object.fromEntries(BOSSES.map((b) => [b.drop, `From ${b.name}, on stage ${balance.bosses[b.id].stage} of ${TUNNEL.name}`])), // docs/design/mine-bosses.md
};

/** GATHER-10: the stage each of the mine's finds after Stone opens at, as "05". */
const MINED: Partial<Record<string, string>> = Object.fromEntries(findsOf("mining").filter((d) => d.from > 1).map((d) => [d.itemId, stageName(d.from)]));
/** The same for the woods' after Oak Wood, and what a rune of each kind is made of (MAGIC-11). */
const FORAGED: Partial<Record<string, string>> = Object.fromEntries(findsOf("foraging").filter((d) => d.from > 1).map((d) => [d.itemId, stageName(d.from)]));
const RUNE_FOR: Partial<Record<string, string>> = { honey: "Efficiency", "four-leaf-clover": "Luck", walnut: "Unbreaking", "owl-feather": "Wisdom", "maple-wood": "tier 1", "willow-wood": "tier 2", "cherry-wood": "tier 3" };
/** docs/design/smelters.md (SMELT-3): the ore an ingot comes from. */
const smeltedFrom = (id: BagItemId) => (id === "coal" ? null : (SMELTS.find((s) => s.ingot === id)?.ore ?? null)); // Coal is mined too
/** GATHER-11: the cut jewels, which players only have from before. */
const isCut = (id: BagItemId) => TUNNELS.some((t) => t.jewel === id);

const month = (m: Month) => MONTH_NAMES[m];
/** "Spring", or "Spring, Summer and Fall". */
export const months = (crop: Crop) => crop.months.map(month).join(", ").replace(/, ([^,]*)$/, " and $1");

/** An item's category, or null for Peachies (the HUD shows it). */
export function categoryOf(id: BagItemId): Category | null {
  if (medalOf(id)) return "medals";
  if (id === "gold") return null;
  if (id in TOOLS || toolInfo(id)) return "tools";
  if (isFish(id)) return "fish"; // AQUA-3
  if (id === "milk" || id === "feed" || id === "egg") return "animals"; // specs 048 and 050; Milk is food too (COOK-4)
  if (isMagic(id)) return "magic";
  if (clothesOf(id)) return "clothes";
  if (foodInfo(id) || dairyOf(id) || id === "honey") return "food";
  if (id === "stone" || id === "diamond" || smeltedFrom(id) || id in MINED || TUNNELS.some((t) => t.uncut === id || t.jewel === id)) return "stone";
  if (id in KEEPSAKES) return "keepsakes";
  if (id === "oak-wood" || id === "wood-planks" || id in FORAGED || WOODLANDS.some((w) => w.discovery === id)) return "woods";
  if (CROPS.some((c) => c.seed === id)) return "seeds";
  return "crops";
}

/** Where an item comes from, in a short line. */
export function originOf(bagId: BagItemId): string {
  const medal = medalOf(bagId);
  if (medal) return `From Bonnie Fyde, for a top-3 week. Can't be sold.`;
  const id = bagId as ItemId;
  const tool = toolInfo(id);
  if (tool) {
    if (tool.price === null) return "Made at your workbench"; // CRAFT-3
    return id in balance.crafting.recipes ? `${TOOLS[tool.kind]}, or made at your workbench` : `${TOOLS[tool.kind]}, free`; // TOWN-7
  }
  if (id in KEEPSAKES) return KEEPSAKES[id]!;
  // AVATAR-27, TOWN-9
  if (clothesOf(id)) return `${(STARTER_CLOTHES as readonly string[]).includes(id) ? "Every farmer starts with one, and Taylor Hemmings sells more" : clothesOf(id)!.set ? "Taylor Hemmings sells it" : "Can't be found for now"}. Put it on in Profile, under Wardrobe`;
  if (id === "milk") return "From your cows. Drink it, or use it in your creamery. Daisy Grazer buys it"; // docs/design/animals.md
  if (dairyOf(id)) return `Made in your creamery${foodInfo(id) ? "" : ". Can't be eaten on its own"}`; // CREAM-3
  if (id === "wood-planks") return "Sawn from any wood at your workbench. Nearly everything is built from them"; // CRAFT-9
  // GATHER-5
  if (id in FORAGED) return `Found foraging, from stage ${FORAGED[id]}. ${id === "honey" ? "Makes Yogurt in your creamery, and" : isWood(id) ? "Saw it into planks, or make" : "Makes"} ${RUNE_FOR[id]} runes at your magic table`;
  if (id === "glass-bottle") return "Made from Glass at your workbench. Potions go in it"; // CRAFT-8
  if (id === "paper") return "Made from Wood Planks at your workbench. Spell scrolls are written on it";
  if (potionOf(id)) return "Brewed on your alchemy stand"; // ALCH-3
  if (spellInfo(id)) return "Made at your magic table. Cast it in a battle, with the Item button"; // MAGIC-2, COMBAT-19
  if (runeOf(id)) return "Made at your magic table, and goes on a tool there"; // MAGIC-6
  if (foodInfo(id)) return `${isDrink(id) ? "Brewed" : "Cooked"} in your kitchen`; // COOK-2
  if (id === "diamond") return "Cut from an Uncut Diamond at your workbench. Makes Diamond tools and armor there"; // CRAFT-7
  if (id === "glass") return "Smelted from Sand. For an aquarium, an alchemy stand or a Glass Bottle"; // SMELT-3, AQUA-1
  const smelted = smeltedFrom(id);
  if (smelted) return `Smelted from ${itemName(smelted)}. Makes tools at your workbench`; // SMELT-3
  const rarity = rarityOf(id);
  if (rarity) {
    const set = setOf(id)!;
    return `${RARITY_NAME[rarity]}. Caught at ${POND.name}${set === "core" ? "" : ` in ${MONTH_NAMES[set]}`}`; // FISH-3, FISH-9
  }
  if (id === "feed") return "Daisy Grazer sells it. 1 fills a trough";
  if (id === "egg") return "From your chickens. Daisy Grazer buys it"; // docs/design/animals.md
  if (id === "stone") return `Found in ${TUNNEL.name}`;
  const from = MINED[id];
  if (from) return `Found in ${TUNNEL.name}, from stage ${from}${id === "coal" ? ", or smelted from Wood Planks" : id === "sand" ? ". Smelt it into Glass" : id === "uncut-diamond" ? ". Cut it at your workbench" : ". Smelt it into an ingot"}`;
  if (TUNNELS.some((t) => t.uncut === id)) return "Can't be found for now. Rocky Rhodes still buys them"; // GATHER-12
  if (isCut(id)) return "A cut jewel. The mine gives only uncut ones"; // GATHER-11
  if (id === "oak-wood") return `Found in ${WOODLAND.name}. Saw it into planks at your workbench`;
  if (WOODLANDS.some((w) => w.discovery === id)) return "Can't be found for now. Walter Wall still buys them"; // GATHER-12
  const seed = CROPS.find((c) => c.seed === id);
  if (seed) return `Petunia sells these in ${months(seed)}`;
  const crop = CROPS.find((c) => c.id === id)!;
  return `Plant in ${months(crop)}`;
}
