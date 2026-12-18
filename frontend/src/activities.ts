import type { InventoryItem, ItemId } from "@shared/items";
import type { Pond } from "@shared/ponds";
import type { PlayerStats } from "@shared/types";
import type { Tunnel } from "@shared/tunnels";
import { castLine, swingPick } from "./api";
import type { AnimIcon, Scene } from "./icons";

// The two energy activities, fishing (specs 020, 021) and mining (spec 025), described the same way
// so one screen shows both. The server rolls and keeps everything; these are words and pictures.

/** What one go at an activity came to. */
export type ActResult =
  | { kind: "done"; found: InventoryItem | null; stats: PlayerStats }
  | { kind: "refused"; message: string };

export interface Activity {
  /** The place's name and its two scene frames. */
  place: { id: string; name: string };
  scenes: [Scene, Scene];
  /** The tool the player must carry. */
  tool: ItemId;
  /** The animation's frames, in order (spec 028). */
  frames: readonly AnimIcon[];
  button: string;
  busy: string;
  tooTired: string;
  noTool: string;
  miss: string;
  found: (name: string) => string;
  act: () => Promise<ActResult>;
}

export function fishingAt(pond: Pond): Activity {
  return {
    place: pond,
    scenes: [`${pond.id}-1`, `${pond.id}-2`],
    tool: "fishing-pole",
    frames: ["cast-1", "cast-2", "cast-3", "cast-4"],
    button: "Fish",
    busy: "Casting…",
    tooTired: "Too tired to fish. You need 10 energy.",
    noTool: "You need a fishing pole.",
    miss: "Nothing bit. Try again.",
    found: (name) => `You caught a ${name}!`,
    act: async () => {
      const answer = await castLine(pond.id);
      return answer.kind === "cast"
        ? { kind: "done", found: answer.result.catch, stats: answer.result.stats }
        : { kind: "refused", message: answer.message };
    },
  };
}

export function miningAt(tunnel: Tunnel): Activity {
  return {
    place: tunnel,
    scenes: [`${tunnel.id}-1`, `${tunnel.id}-2`],
    tool: "pickaxe",
    frames: ["swing-1", "swing-2", "swing-3", "swing-4"],
    button: "Mine",
    busy: "Swinging…",
    tooTired: "Too tired to mine. You need 10 energy.",
    noTool: "You need a pickaxe.",
    miss: "Just dust. Try again.",
    // "You found Stone!" but "You found a Bloomstone!" (spec 025 rule 5).
    found: (name) => (name === "Stone" ? "You found Stone!" : `You found a ${name}!`),
    act: async () => {
      const answer = await swingPick(tunnel.id);
      return answer.kind === "swing"
        ? { kind: "done", found: answer.result.find, stats: answer.result.stats }
        : { kind: "refused", message: answer.message };
    },
  };
}
