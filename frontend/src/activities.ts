import type { InventoryItem, ItemId } from "@shared/items";
import type { Pond } from "@shared/ponds";
import type { Battle, PlayerStats, StageAt, StageSkill } from "@shared/types";
import type { GatherTool } from "@shared/tools";
import { TUNNELS, type Tunnel } from "@shared/tunnels";
import type { Woodland } from "@shared/woodlands";
import { castLine, forage, swingPick } from "./api";
import type { AnimIcon, Scene } from "./icons";
import type { Page } from "./menus";

// The two energy activities, fishing (specs 020, 021) and mining (docs/design/gathering.md), described the same way
// so one screen shows both. The server rolls and keeps everything; these are words and pictures.

/** What one go at an activity came to. */
export type ActResult =
  | { kind: "done"; finds: InventoryItem[]; stats: PlayerStats }
  | { kind: "battle"; battle: Battle; stats: PlayerStats } // docs/design/combat.md: a d20 of 1
  | { kind: "refused"; message: string };

/** GATHER-5: everything a go found; a server from before the dice sends only the one. */
const findsOf = (finds: InventoryItem[] | undefined, only: InventoryItem | null): InventoryItem[] => finds ?? (only ? [only] : []);

export interface Activity {
  /** The skill it trains (docs/design/skills.md). */
  skill: StageSkill;
  /** The place's name and its scene, behind the character (ACT-1). */
  place: { id: string; name: string };
  scenes: [Scene, Scene];
  /** The tool the player must carry, any tier (GATHER-8), and what it is called in general. */
  tool: GatherTool;
  toolName: string;
  /** The place's own fish or jewel: a "Seasonal find!" (docs/ux/action-screens.md). */
  seasonal: ItemId;
  /** What counts as "in your bag" here, and how it is said (docs/ux/action-screens.md). */
  bag: readonly ItemId[];
  bagWord: string;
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
  /** One go, at a stage already reached; without one, the furthest (STAGE-7). */
  act: (stage?: StageAt) => Promise<ActResult>;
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
    giver: { page: "gill", label: "Visit Gill" },
    frames: ["cast-1", "cast-2", "cast-3", "cast-4"],
    button: "Cast your line",
    busy: "Casting…",
    tooTired: "You're out of energy. Sleep at your farm to fill it up.",
    noTool: "You need a fishing pole. Gill Netter gives your first one free.",
    miss: "Nothing bit. Try again.",
    found: (name, n) => (n > 1 ? `You caught ${n} ${name}!` : `You caught a ${name}!`),
    act: async (stage) => {
      const answer = await castLine(pond.id, stage);
      return answer.kind === "cast"
        ? answer.result.battle
          ? { kind: "battle", battle: answer.result.battle, stats: answer.result.stats }
          : { kind: "done", finds: findsOf(answer.result.finds, answer.result.catch), stats: answer.result.stats }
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
    seasonal: tunnel.uncut,
    bag: ["stone", "coal", "iron-ore", "gold-ore", "uncut-diamond", ...TUNNELS.flatMap((t) => [t.uncut, t.jewel])],
    bagWord: "stone, ores and jewels",
    giver: { page: "rocky", label: "Visit Rocky" },
    frames: ["swing-1", "swing-2", "swing-3", "swing-4"],
    button: "Swing your pickaxe",
    busy: "Swinging…",
    tooTired: "You're out of energy. Sleep at your farm to fill it up.",
    noTool: "You need a pickaxe. Rocky Rhodes gives your first one free.",
    miss: "Just dust. Try again.",
    // "You found Stone!" but "You found a Bloomstone!" (docs/design/gathering.md).
    found: (name, n) => (n > 1 ? `You found ${n} ${name}!` : name === "Stone" ? "You found Stone!" : `You found a ${name}!`),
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
    scenes: [`${woodland.id}-1`, `${woodland.id}-2`],
    tool: "axe",
    toolName: "Axe",
    seasonal: woodland.discovery,
    bag: ["oak-wood", "honey", "fairy-truffle", "golden-honeycomb", "royal-acorn", "frostcap-mushroom"],
    bagWord: "wood and finds",
    giver: { page: "walter", label: "Visit Walter" },
    frames: ["chop-1", "chop-2", "chop-3", "chop-4"],
    button: "Forage",
    busy: "Foraging…",
    tooTired: "You're out of energy. Sleep at your farm to fill it up.",
    noTool: "You need an axe. Walter Wall gives your first one free.",
    miss: "Just leaves. Try again.",
    found: (name, n) => (n > 1 ? `You found ${n} ${name}!` : name === "Oak Wood" || name === "Honey" ? `You found ${name}!` : `You found a ${name}!`),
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
