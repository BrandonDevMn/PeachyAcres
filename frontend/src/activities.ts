import { FISH, type Rarity } from "@shared/fish";
import type { InventoryItem, ItemId } from "@shared/items";
import type { Pond } from "@shared/ponds";
import type { Battle, PlayerStats, StageAt, StageSkill } from "@shared/types";
import type { GatherTool } from "@shared/tools";
import { TUNNELS, type Tunnel } from "@shared/tunnels";
import type { Woodland } from "@shared/woodlands";
import { castLine, forage, swingPick } from "./api";
import type { AnimIcon } from "./icons";
import { withA } from "./rarity";
import type { Page } from "./menus";

// The two energy activities, fishing (specs 020, 021) and mining (docs/design/gathering.md), described the same way
// so one screen shows both. The server rolls and keeps everything; these are words and pictures.

/** What one go at an activity came to. */
export type ActResult =
  | { kind: "done"; finds: InventoryItem[]; stats: PlayerStats; /** FISH-3: a catch's, to turn over. */ rarity?: Rarity; /** FISH-10: the first of this fish. */ first?: boolean }
  | { kind: "battle"; battle: Battle; stats: PlayerStats } // docs/design/combat.md: none until there are bosses
  | { kind: "refused"; message: string };

/** GATHER-5: everything a go found; a server from before the dice sends only the one. */
const findsOf = (finds: InventoryItem[] | undefined, only: InventoryItem | null): InventoryItem[] => finds ?? (only ? [only] : []);

export interface Activity {
  /** The skill it trains (docs/design/skills.md). */
  skill: StageSkill;
  place: { id: string; name: string };
  /** The tool the player must carry, any tier (GATHER-8), and what it is called in general. */
  tool: GatherTool;
  toolName: string;
  /** What counts as "in your bag" here, and how it is said (docs/ux/action-screens.md). */
  bag: readonly ItemId[];
  bagWord: string;
  /** Who hands out the free starter tool (docs/design/town.md), for the no-tool help (docs/ux/action-screens.md). */
  giver: { page: Page; label: string };
  /** The animation's frames, in order (DS-9). */
  frames: readonly AnimIcon[];
  button: string;
  busy: string;
  noTool: string;
  /** ACT-4: how a go that found something begins, and what one that found nothing says. The user's (2026-12-23). */
  cheers: readonly string[];
  misses: readonly string[];
  found: (name: string, quantity: number) => string;
  /** One go, at a stage already reached; without one, the furthest (STAGE-7). Fishing has none (FISH-1). */
  act: (stage?: StageAt) => Promise<ActResult>;
}

export function fishingAt(pond: Pond): Activity {
  return {
    skill: "fishing",
    place: pond,
    tool: "fishing-pole",
    toolName: "Fishing pole",
    bag: FISH,
    bagWord: "fish",
    giver: { page: "gill", label: "Visit Gill" },
    frames: ["cast-1", "cast-2", "cast-3", "cast-4"],
    button: "Cast your line",
    busy: "Casting…",
    noTool: "You need a fishing pole. Gill Netter gives your first one free.",
    cheers: ["Got one!", "Reel it in!", "What a catch!"],
    misses: ["Just a nibble. It got away.", "The pond keeps its secrets for now.", "Only ripples this time."],
    found: (name, n) => (n > 1 ? `You caught ${n} ${name}!` : `You caught ${withA(name)}!`),
    act: async () => {
      const answer = await castLine(pond.id);
      return answer.kind === "cast"
        ? answer.result.battle
          ? { kind: "battle", battle: answer.result.battle, stats: answer.result.stats }
          : { kind: "done", finds: findsOf(answer.result.finds, answer.result.catch), stats: answer.result.stats, rarity: answer.result.rarity, first: answer.result.first }
        : { kind: "refused", message: answer.message };
    },
  };
}

export function miningAt(tunnel: Tunnel): Activity {
  return {
    skill: "mining",
    place: tunnel,
    tool: "pickaxe",
    toolName: "Pickaxe",
    bag: ["stone", "coal", "copper-ore", "sand", "iron-ore", "gold-ore", "uncut-diamond", "darksteel-ore", "mythreal-ore", "adamantine-ore", "necronium-ore", ...TUNNELS.flatMap((t) => [t.uncut, t.jewel])],
    bagWord: "stone, ores and jewels",
    giver: { page: "rocky", label: "Visit Rocky" },
    frames: ["swing-1", "swing-2", "swing-3", "swing-4"],
    button: "Swing your pickaxe",
    busy: "Swinging…",
    noTool: "You need a pickaxe. Rocky Rhodes gives your first one free.",
    cheers: ["Clink!", "Something glints!", "Nice swing!"],
    misses: ["Just dust and echoes.", "The rock won't budge today.", "Nothing but pebbles this time."],
    // "You found Stone!" but "You found an Uncut Diamond!" (docs/design/gathering.md).
    found: (name, n) => (n > 1 ? `You found ${n} ${name}!` : name === "Uncut Diamond" ? "You found an Uncut Diamond!" : `You found ${name}!`),
    act: async (stage) => {
      const answer = await swingPick(tunnel.id, stage);
      return answer.kind === "swing"
        ? answer.result.battle
          ? { kind: "battle", battle: answer.result.battle, stats: answer.result.stats }
          : { kind: "done", finds: findsOf(answer.result.finds, answer.result.find), stats: answer.result.stats }
        : { kind: "refused", message: answer.message };
    },
  };
}

/** Foraging, docs/design/gathering.md: a copy of mining in the woods. */
export function foragingAt(woodland: Woodland): Activity {
  return {
    skill: "foraging",
    place: woodland,
    tool: "axe",
    toolName: "Axe",
    bag: ["oak-wood", "honey", "maple-wood", "four-leaf-clover", "willow-wood", "walnut", "owl-feather", "cherry-wood", "fairy-truffle", "golden-honeycomb", "royal-acorn", "frostcap-mushroom"],
    bagWord: "wood and finds",
    giver: { page: "walter", label: "Visit Walter" },
    frames: ["chop-1", "chop-2", "chop-3", "chop-4"],
    button: "Forage",
    busy: "Foraging…",
    noTool: "You need an axe. Walter Wall gives your first one free.",
    cheers: ["Lucky you!", "The woods are kind!", "Look at that!"],
    misses: ["Only rustling leaves.", "A squirrel got here first.", "The woods are quiet today."],
    found: (name, n) => (n > 1 ? `You found ${n} ${name}!` : name.endsWith(" Wood") || name === "Honey" ? `You found ${name}!` : `You found ${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}!`),
    act: async (stage) => {
      const answer = await forage(woodland.id, stage);
      return answer.kind === "forage"
        ? answer.result.battle
          ? { kind: "battle", battle: answer.result.battle, stats: answer.result.stats }
          : { kind: "done", finds: findsOf(answer.result.finds, answer.result.find), stats: answer.result.stats }
        : { kind: "refused", message: answer.message };
    },
  };
}
