import type { ToolKind } from "@shared/tools";

// Which tool an action uses and how it turned out, for the avatar (docs/ux/avatar.md AVATAR-14, AVATAR-15).
// Read from the requests every page already sends (api.ts), so no page has to know about the farmer.

export type UsedTool = Exclude<ToolKind, "armor">;

/** Fired on window with the kind of tool as its action is sent. */
export const TOOL_USE_EVENT = "peachy:tool-use";
/** How a farmer takes how it went. */
export type Reaction = "hop" | "slump" | "flinch";
/** Fired on window once it's answered, with a Reaction, or null when there's nothing to say. */
export const TOOL_DONE_EVENT = "peachy:tool-done";

const BY_PATH: Record<string, UsedTool> = {
  "/me/fishing/casts": "fishing-pole",
  "/me/mining/swings": "pickaxe",
  "/me/foraging/forages": "axe",
  "/me/field/plantings": "watering-can",
  "/me/field/waterings": "watering-can",
  "/me/field/all": "watering-can",
  "/me/cows/milkings": "milk-pail",
  "/me/chickens/gatherings": "milk-pail",
  "/me/dogs/adventures": "milk-pail",
  "/me/battle/turns": "sword",
};

/** The tool a POST uses, or null. Of a battle's turns only an attack does: not food, a scroll or running. */
export function toolFor(path: string, body: unknown): UsedTool | null {
  const kind = BY_PATH[path];
  if (!kind || (kind === "sword" && !String(body).includes('"action":"attack"'))) return null;
  return kind;
}

interface Outcome {
  finds?: unknown[];
  catch?: unknown;
  find?: unknown;
  fruit?: unknown[];
  milked?: { milk: boolean }[];
  gathered?: { egg: boolean }[];
  adventures?: { found: unknown }[];
  battle?: { status: string };
  events?: { type: string }[];
}

const found = (yes: unknown): Reaction => (yes ? "hop" : "slump");

/**
 * AVATAR-15, AVATAR-22: how what was sent went, or undefined when it's nothing a farmer cares about. Watering without fruit is nothing to be
 * sad about. In a fight, winning and losing count, and being hit, whatever the turn was.
 */
export function reactionTo(path: string, answer: Outcome): Reaction | null | undefined {
  const kind = BY_PATH[path];
  switch (kind) {
    case undefined:
      return undefined;
    case "watering-can":
      return answer.fruit?.length ? "hop" : null;
    case "sword":
      if (answer.battle?.status === "won") return "hop";
      if (answer.battle?.status === "lost") return "slump";
      return answer.events?.some((e) => e.type === "enemy_hit") ? "flinch" : null;
    case "milk-pail":
      return found(answer.milked?.some((c) => c.milk) || answer.gathered?.some((c) => c.egg) || answer.adventures?.some((d) => d.found));
    default:
      return found(answer.finds?.length || answer.catch || answer.find);
  }
}
