import type { AlchemyResponse, AquariumResponse, BonfireResponse, CreameriesResponse, DogsResponse, SmeltersResponse, WorkbenchResponse } from "@shared/types";
import { useSyncExternalStore } from "react";
import { known, onKnown, remember } from "./known";

// What Walter has built and Brewce has sold, docs/ux/app-shell.md (SHELL-17): the launcher shows a building's tile only once the
// player has one. It reads what the server last said (known.ts), so a new building shows at once.

export const BUILDINGS = ["barns", "coops", "dogs", "workbench", "kitchen", "smelters", "creameries", "alchemy", "magic-table", "aquarium", "bonfire"] as const;
export type Building = (typeof BUILDINGS)[number];

/** How many of each the server's remembered answer has. */
const COUNT: Record<Building, () => number | undefined> = {
  barns: () => known<unknown[]>("barns")?.length,
  coops: () => known<unknown[]>("coops")?.length,
  dogs: () => known<DogsResponse>("dogs")?.kennels.length,
  workbench: () => builtOnce("workbench"),
  kitchen: () => builtOnce("kitchen"),
  smelters: () => known<SmeltersResponse>("smelters")?.smelters.length,
  creameries: () => known<CreameriesResponse>("creameries")?.creameries.length,
  alchemy: () => known<AlchemyResponse>("alchemy")?.stands.length,
  "magic-table": () => builtOnce("magic-table"),
  aquarium: () => builtOnce("aquarium"),
  bonfire: () => builtOnce("bonfire"),
};
function builtOnce(key: "workbench" | "kitchen" | "magic-table" | "aquarium" | "bonfire") {
  const answer = known<WorkbenchResponse | AquariumResponse | BonfireResponse>(key);
  return answer ? Number(answer.built) : undefined;
}
const unread = (building: Building) => `${building}: can't tell`;

/** The game couldn't find out, so its tile shows: nobody loses the way to their own barn. */
export const cantTell = (building: Building) => void remember(unread(building), true);

/** SHELL-17: one built, or no way to tell. Not known yet is no. */
const shows = (building: Building) => (COUNT[building]() ?? (known(unread(building)) ? 1 : 0)) > 0;

const snapshot = () => BUILDINGS.filter(shows).join(" ");

/** Which buildings' tiles show, kept up to date. */
export function useBuilt(): (building: Building) => boolean {
  const built = useSyncExternalStore(onKnown, snapshot).split(" ");
  return (building) => built.includes(building);
}
