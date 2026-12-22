import type { InventoryItem, ItemId } from "@shared/items";
import type { Pond } from "@shared/ponds";
import type { Battle, PlayerStats, SkillId } from "@shared/types";
import type { ToolKind } from "@shared/tools";
import type { Tunnel } from "@shared/tunnels";
import type { Woodland } from "@shared/woodlands";
import { castLine, forage, swingPick } from "./api";
import type { AnimIcon, Scene } from "./icons";
import type { Page } from "./menus";

// The two energy activities, fishing (specs 020, 021) and mining (docs/design/gathering.md), described the same way
// so one screen shows both. The server rolls and keeps everything; these are words and pictures.

/** What one go at an activity came to. */
export type ActResult =
  | { kind: "done"; found: InventoryItem | null; stats: PlayerStats }
  | { kind: "battle"; battle: Battle; stats: PlayerStats } // docs/design/combat.md: a d20 of 1
  | { kind: "refused"; message: string };

export interface Activity {
  /** The skill it trains (docs/design/skills.md). */
  skill: SkillId;
  /** The place's name and its two scene frames. */
  place: { id: string; name: string };
  scenes: [Scene, Scene];
  /** The tool the player must carry, any tier (GATHER-8), and what it is called in general. */
  tool: ToolKind;
  toolName: string;
  /** The place's own fish or jewel: a "Seasonal find!" (docs/ux/action-screens.md). */
  seasonal: ItemId;
  /** What counts as "in your bag" here, and how it is said (docs/ux/action-screens.md). */
  bag: readonly ItemId[];
  bagWord: string;
  /** "casts" or "swings", for "{n} casts left today" (docs/ux/action-screens.md). */
  goes: string;
  /** Who hands out the free starter tool (docs/design/town.md), for the no-tool help (docs/ux/action-screens.md). */
  giver: { page: Page; label: string };
  /** The animation's frames, in order (DS-9). */
  frames: readonly AnimIcon[];
  button: string;
  busy: string;
  tooTired: string;
  noTool: string;
  miss: string;
  found: (name: string, quantity: number) => string;
  act: () => Promise<ActResult>;
}

export function fishingAt(pond: Pond): Activity {
  return {
    skill: "fishing",
    place: pond,
    scenes: [`${pond.id}-1`, `${pond.id}-2`],
    tool: "fishing-pole",
    toolName: "Fishing pole",
    seasonal: pond.fish,
    bag: ["trout", "bloom-bass", "sunburn-trout", "pumpkin-perch", "frostbite-flounder"],
    bagWord: "fish",
    goes: "casts",
    giver: { page: "gill", label: "Visit Gill" },
    frames: ["cast-1", "cast-2", "cast-3", "cast-4"],
    button: "Cast your line",
    busy: "Casting…",
    tooTired: "You're out of energy. Sleep at your farm to fill it up.",
    noTool: "You need a fishing pole. Gill McReel gives your first one free.",
    miss: "Nothing bit. Try again.",
    found: (name, n) => (n > 1 ? `You caught ${n} ${name}!` : `You caught a ${name}!`),
    act: async () => {
      const answer = await castLine(pond.id);
      return answer.kind === "cast"
        ? answer.result.battle
          ? { kind: "battle", battle: answer.result.battle, stats: answer.result.stats }
          : { kind: "done", found: answer.result.catch, stats: answer.result.stats }
        : { kind: "refused", message: answer.message };
    },
  };
}

export function miningAt(tunnel: Tunnel): Activity {
  return {
    skill: "mining",
    place: tunnel,
    scenes: [`${tunnel.id}-1`, `${tunnel.id}-2`],
    tool: "pickaxe",
    toolName: "Pickaxe",
    seasonal: tunnel.jewel,
    bag: ["stone", "bloomstone", "sunburst-ruby", "amberleaf", "frost-sapphire"],
    bagWord: "stone and jewels",
    goes: "swings",
    giver: { page: "rocky", label: "Visit Rocky" },
    frames: ["swing-1", "swing-2", "swing-3", "swing-4"],
    button: "Swing your pickaxe",
    busy: "Swinging…",
    tooTired: "You're out of energy. Sleep at your farm to fill it up.",
    noTool: "You need a pickaxe. Rocky McPebble gives your first one free.",
    miss: "Just dust. Try again.",
    // "You found Stone!" but "You found a Bloomstone!" (docs/design/gathering.md).
    found: (name, n) => (n > 1 ? `You found ${n} ${name}!` : name === "Stone" ? "You found Stone!" : `You found a ${name}!`),
    act: async () => {
      const answer = await swingPick(tunnel.id);
      return answer.kind === "swing"
        ? answer.result.battle
          ? { kind: "battle", battle: answer.result.battle, stats: answer.result.stats }
          : { kind: "done", found: answer.result.find, stats: answer.result.stats }
        : { kind: "refused", message: answer.message };
    },
  };
}

/** Foraging, docs/design/gathering.md: a copy of mining in the woods. */
export function foragingAt(woodland: Woodland): Activity {
  return {
    skill: "foraging",
    place: woodland,
    scenes: [`${woodland.id}-1`, `${woodland.id}-2`],
    tool: "axe",
    toolName: "Axe",
    seasonal: woodland.discovery,
    bag: ["oak-wood", "fairy-truffle", "golden-honeycomb", "royal-acorn", "frostcap-mushroom"],
    bagWord: "wood and finds",
    goes: "forages",
    giver: { page: "timber", label: "Visit Timber" },
    frames: ["chop-1", "chop-2", "chop-3", "chop-4"],
    button: "Forage",
    busy: "Foraging…",
    tooTired: "You're out of energy. Sleep at your farm to fill it up.",
    noTool: "You need an axe. Timber McStump gives your first one free.",
    miss: "Just leaves. Try again.",
    found: (name, n) => (n > 1 ? `You found ${n} ${name}!` : name === "Oak Wood" ? "You found Oak Wood!" : `You found a ${name}!`),
    act: async () => {
      const answer = await forage(woodland.id);
      return answer.kind === "forage"
        ? answer.result.battle
          ? { kind: "battle", battle: answer.result.battle, stats: answer.result.stats }
          : { kind: "done", found: answer.result.find, stats: answer.result.stats }
        : { kind: "refused", message: answer.message };
    },
  };
}
