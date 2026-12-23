import { CROPS, type Crop } from "@shared/crops";
import { dairyOf } from "@shared/creameries";
import { foodInfo, isDrink } from "@shared/food";
import { SMELTS } from "@shared/smelting";
import { type BagItemId, type ItemId, itemName, medalOf } from "@shared/items";
import { PONDS } from "@shared/ponds";
import { balance } from "@shared/balance";
import { type Tool, toolInfo } from "@shared/tools";
import type { Month, StageAt, StageSkill } from "@shared/types";
import { TUNNELS } from "@shared/tunnels";
import { WOODLANDS } from "@shared/woodlands";
import { MONTH_NAMES } from "./calendar";

// What the Bag says about an item, docs/ux/bag-and-you.md (BAG-4). Everything
// here comes from the shared lists (ponds, tunnels, crops); nothing is made up. Prices are not
// here: the item's sheet asks the shop that buys it.

export const CATEGORIES = ["tools", "fish", "stone", "woods", "seeds", "crops", "animals", "food", "keepsakes", "medals"] as const;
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
};

const TOOLS: Partial<Record<ItemId, string>> = {
  "fishing-pole": "From Gill Netter",
  pickaxe: "From Rocky Rhodes",
  "watering-can": "From Petunia Potts",
  axe: "From Walter Wall",
  sword: "From Marnie Trinkett", // docs/design/town.md
  "milk-pail": "From Daisy Grazer", // docs/design/animals.md
};

/** What a tool does, in a short line for its shop (TOWNUI-4). Wooden ones add no chance. */
export function toolLine(tool: Tool): string {
  const plus = (what: string) => (tool.bonus > 0 ? `+${tool.bonus}% ${what}` : null);
  const lines: Record<Tool["kind"], (string | null)[]> = {
    "fishing-pole": [`${tool.energyPerGo} energy, finds ${upTo(tool.findDie)}`, plus("chance")],
    pickaxe: [`${tool.energyPerGo} energy, finds ${upTo(tool.findDie)}`, plus("chance")],
    axe: [`${tool.energyPerGo} energy, finds ${upTo(tool.findDie)}`, plus("chance")],
    "watering-can": [`${tool.energyPerGo} energy a crop`, plus("abundant harvests")],
    sword: [`Hits for ${1 + tool.attackBonus} to ${balance.combat.attackDie + tool.attackBonus}`, plus("to run away")],
    "milk-pail": [plus("milk, eggs and dog finds") ?? "For milk, eggs and dog adventures"],
  };
  return [...lines[tool.kind], `lasts ${tool.durability} uses`].filter(Boolean).join(", ");
}
/** COOK-4: "+3 health, +5 energy". What it adds nothing to is left out. */
export const gainText = (g: { health: number; energy: number }) => [g.health && `+${g.health} health`, g.energy && `+${g.energy} energy`].filter(Boolean).join(", ");
const upTo = (die: number) => (die > 1 ? `1 to ${die}` : "1");

/** Battle drops, docs/design/combat.md and 040-marnie-mckeepsake.md. */
const KEEPSAKES: Partial<Record<ItemId, string>> = {
  bone: "From Rattlebones in the tunnels",
  "serpent-scale": "From the Pond Serpent at the ponds",
  "tuft-of-fur": "From Sasquatch in the woods",
};

/** GATHER-10: the stage each find opens at, as "3-1". */
const stageName = (at: StageAt) => `${at.world}-${at.stage}`;
const ORES: Partial<Record<string, string>> = Object.fromEntries(
  balance.gathering.dice.mining.filter((d) => d.find !== "stone" && d.find !== "seasonal").map((d) => [d.find, stageName(d.from)]),
);
const seasonalFrom = (gather: StageSkill) => stageName(balance.gathering.dice[gather].find((d) => d.find === "seasonal")!.from);
const SEASONAL_FROM: Record<StageSkill, string> = { fishing: seasonalFrom("fishing"), mining: seasonalFrom("mining"), foraging: seasonalFrom("foraging") };
/** The stage Honey opens at (GATHER-5). */
export const HONEY_FROM = stageName(balance.gathering.dice.foraging.find((d) => d.find === "honey")!.from);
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
  if (id === "trout" || PONDS.some((p) => p.fish === id)) return "fish";
  if (id === "milk" || id === "feed" || id === "egg") return "animals"; // specs 048 and 050; Milk is food too (COOK-4)
  if (foodInfo(id) || dairyOf(id) || id === "honey") return "food";
  if (id === "stone" || smeltedFrom(id) || id in ORES || TUNNELS.some((t) => t.uncut === id || t.jewel === id)) return "stone";
  if (id in KEEPSAKES) return "keepsakes";
  if (id === "oak-wood" || WOODLANDS.some((w) => w.discovery === id)) return "woods";
  if (CROPS.some((c) => c.seed === id)) return "seeds";
  return "crops";
}

/** Where an item comes from, in a short line. */
export function originOf(bagId: BagItemId): string {
  const medal = medalOf(bagId);
  if (medal) return `From Bonnie Fyde, for a top-3 week. Can't be sold.`;
  const id = bagId as ItemId;
  const tool = TOOLS[toolInfo(id)?.kind ?? id] ?? KEEPSAKES[id];
  if (tool) return id in balance.crafting.recipes ? `${tool}, or made at your workbench` : tool; // CRAFT-3
  if (id === "milk") return "From your cows. Drink it, or use it in your creamery. Daisy Grazer buys it"; // docs/design/animals.md
  if (dairyOf(id)) return `Made in your creamery${foodInfo(id) ? "" : ". Can't be eaten on its own"}`; // CREAM-3
  if (id === "honey") return `Found in every season's woodland, from stage ${HONEY_FROM}. Makes Yogurt in your creamery`; // GATHER-5
  if (foodInfo(id)) return `${isDrink(id) ? "Brewed" : "Cooked"} in your kitchen`; // COOK-2
  const smelted = smeltedFrom(id);
  if (smelted) return `Smelted from ${itemName(smelted)}. Makes tools at your workbench`; // SMELT-3
  if (id === "trout") return "Caught at every season's pond";
  if (id === "feed") return "Daisy Grazer sells it. 1 fills a trough";
  if (id === "egg") return "From your chickens. Daisy Grazer buys it"; // docs/design/animals.md
  const pond = PONDS.find((p) => p.fish === id);
  if (pond) return `Caught at ${pond.name} in ${month(pond.month)}, from stage ${SEASONAL_FROM.fishing}`;
  if (id === "stone") return "Found in every season's tunnel";
  const ore = ORES[id];
  if (ore) return `Found in every season's tunnel, from stage ${ore}${id === "coal" ? ", or smelted from Oak Wood" : ""}`;
  const tunnel = TUNNELS.find((t) => t.uncut === id);
  if (tunnel) return `Found in ${tunnel.name} in ${month(tunnel.month)}, from stage ${SEASONAL_FROM.mining}`;
  if (isCut(id)) return "A cut jewel. The mine gives only uncut ones, and nobody buys these for now"; // GATHER-11
  if (id === "oak-wood") return "Found in every season's woodland";
  const woodland = WOODLANDS.find((w) => w.discovery === id);
  if (woodland) return `Found in ${woodland.name} in ${month(woodland.month)}, from stage ${SEASONAL_FROM.foraging}`;
  const seed = CROPS.find((c) => c.seed === id);
  if (seed) return `Petunia sells these in ${months(seed)}`;
  const crop = CROPS.find((c) => c.id === id)!;
  return `Plant in ${months(crop)}`;
}

/** Who might buy an item; the shop's own answer says whether and for how much. */
export function buyerOf(id: BagItemId): "gill" | "rocky" | "petunia" | "walter" | "marnie" | "daisy" | null {
  if (id in balance.shops.buys.daisy) return "daisy"; // TOWN-2
  if (isCut(id) || smeltedFrom(id)) return null; // TOWN-2
  const category = categoryOf(id);
  return category === "fish" ? "gill" : category === "stone" ? "rocky" : category === "crops" ? "petunia" : category === "woods" ? "walter" : category === "keepsakes" ? "marnie" : null;
}
