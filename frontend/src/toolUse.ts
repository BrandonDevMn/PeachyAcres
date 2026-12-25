import type { ToolKind } from "@shared/tools";

// Which tool an action uses and how it turned out, for the farmer on the bar (docs/ux/avatar.md AVATAR-14, AVATAR-15).
// Read from the requests every page already sends (api.ts), so no page has to know about the farmer.

export type UsedTool = Exclude<ToolKind, "armor">;

/** Fired on window with the kind of tool as its action is sent. */
export const TOOL_USE_EVENT = "peachy:tool-use";
/** Fired on window once it's answered: true found something, false found nothing, null nothing to say. */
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
}

/** AVATAR-15: whether it found something. Watering without fruit is nothing to be sad about, and a fight only counts once it's won. */
export function foundBy(kind: UsedTool, answer: Outcome): boolean | null {
  switch (kind) {
    case "watering-can":
      return answer.fruit?.length ? true : null;
    case "sword":
      return answer.battle?.status === "won" ? true : null;
    case "milk-pail":
      return Boolean(answer.milked?.some((c) => c.milk) || answer.gathered?.some((c) => c.egg) || answer.adventures?.some((d) => d.found));
    default:
      return Boolean(answer.finds?.length || answer.catch || answer.find);
  }
}
